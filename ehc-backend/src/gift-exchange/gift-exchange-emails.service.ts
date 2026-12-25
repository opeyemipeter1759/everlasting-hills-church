import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GiftDrawStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { lagosDate } from '../message-templates/email-budget.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildGiftPartnerEmail } from '../notifications/templates/gift-partner.email';
import { PrismaService } from '../prisma/prisma.service';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';
import { removeFromCircle } from './gift-exchange-pairing';

const ACTION = 'EMAIL_PARTNERS';
const REMOVE_ACTION = 'REMOVE_FROM_PAIRS';
const ENTITY = 'GiftExchangeDraw';

/**
 * Emails every member in the approved draw who they buy for. It goes out once
 * per approval: the send is recorded in the audit log, and Resend's idempotency
 * key covers two clicks at the same moment. Reopening and approving again
 * allows a new send, since partners may have changed.
 */
@Injectable()
export class GiftExchangeEmailsService {
  private readonly logger = new Logger(GiftExchangeEmailsService.name);
  private readonly tenantId: string;
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly draws: GiftExchangeDrawService,
    private readonly notifications: NotificationsService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.appUrl = config.get('FRONTEND_URL', { infer: true }) ?? 'https://www.everlastinghills.church';
  }

  /** When the partners were emailed for the current approval, if they were. */
  async status(now = new Date()) {
    const draw = await this.draws.currentDraw(now);
    const sent = draw?.status === GiftDrawStatus.APPROVED && draw.approvedAt ? await this.lastSend(draw.id, draw.approvedAt) : null;
    return { emailedAt: sent?.createdAt.toISOString() ?? null };
  }

  /** Emails everyone their partner. `date` is the exchange day, YYYY-MM-DD in Lagos. */
  async send(actor: AuthUser, date: string, now = new Date()) {
    const dateLabel = exchangeDateLabel(date);
    if (!dateLabel) throw new BadRequestException('Choose a real date for the gift exchange.');
    if (date < lagosDate(now)) throw new BadRequestException('The gift exchange date has already passed.');

    const draw = await this.draws.currentDraw(now);
    if (draw?.status !== GiftDrawStatus.APPROVED || !draw.approvedAt) throw new ConflictException('Approve the pairs before emailing them.');
    if (await this.lastSend(draw.id, draw.approvedAt)) throw new ConflictException('Everyone has already been emailed their partner.');

    const ids = [...new Set(draw.Pairs.flatMap((p) => [p.giverId, p.receiverId]))];
    const members = await this.prisma.member.findMany({
      where: { id: { in: ids }, tenantId: this.tenantId },
      select: { id: true, firstName: true, lastName: true, email: true, status: true },
    });
    const byId = new Map(members.map((m) => [m.id, m]));
    const notEmailed: string[] = [];
    // A fixed order, so a repeat of the same send is the same batch to Resend.
    const emails = [...draw.Pairs].sort((a, b) => a.giverId.localeCompare(b.giverId)).flatMap((p) => {
      const giver = byId.get(p.giverId);
      const receiver = byId.get(p.receiverId);
      const to = giver?.email?.trim();
      if (!giver || !receiver || !to || giver.status !== 'ACTIVE') {
        notEmailed.push(giver ? `${giver.firstName} ${giver.lastName}`.trim() : 'Removed member');
        return [];
      }
      const partnerName = `${receiver.firstName} ${receiver.lastName}`.trim();
      return [buildGiftPartnerEmail({ to, firstName: giver.firstName, partnerName, dateLabel, appUrl: this.appUrl })];
    });
    if (!emails.length) throw new BadRequestException('Nobody in the draw has an email address.');

    try {
      await this.notifications.deliverBatch(emails, `gift-partner/${draw.id}/${draw.approvedAt.getTime()}`);
    } catch (err) {
      this.logger.error(`Gift partner emails failed: ${(err as Error).message}`);
      throw new UnprocessableEntityException(`The emails could not be sent. ${(err as Error).message}`);
    }
    await this.prisma.auditLog.create({
      data: {
        id: randomUUID(), tenantId: this.tenantId, actorId: actor.profileId ?? actor.userId,
        action: ACTION, entity: ENTITY, entityId: draw.id, after: { date, sent: emails.length, notEmailed: notEmailed.length }, createdAt: now,
      },
    });
    return { emailedAt: now.toISOString(), sent: emails.length, notEmailed };
  }

  /**
   * Takes a member out of the approved pairs. Whoever was buying for them now
   * buys for the person they had, and is emailed the new name if partners were
   * already emailed. Nobody else changes, so nobody else is emailed.
   * The email goes first: if it fails nothing has changed and the admin can
   * retry, and the idempotency key stops a retry emailing twice.
   */
  async removeMember(actor: AuthUser, memberId: string, now = new Date()) {
    const draw = await this.draws.currentDraw(now);
    if (draw?.status !== GiftDrawStatus.APPROVED || !draw.approvedAt) throw new ConflictException('The pairs are not approved.');
    const edit = removeFromCircle(draw.Pairs, memberId);
    if (!edit.deletes.length) throw new NotFoundException('That member is not in the pairs.');
    const change = edit.updates[0];
    if (!change) throw new BadRequestException('That would leave the other person without a partner. Reopen the pairs to change them.');

    const members = await this.prisma.member.findMany({
      where: { id: { in: [change.giverId, change.receiverId] }, tenantId: this.tenantId },
      select: { id: true, firstName: true, lastName: true, email: true, status: true },
    });
    const giver = members.find((m) => m.id === change.giverId);
    const receiver = members.find((m) => m.id === change.receiverId);
    if (!giver || !receiver) throw new NotFoundException('One of the members no longer exists. Reopen the pairs to change them.');
    const partnerName = `${receiver.firstName} ${receiver.lastName}`.trim();

    const lastSend = await this.lastSend(draw.id, draw.approvedAt);
    const date = (lastSend?.after as { date?: string } | null)?.date;
    const dateLabel = date ? exchangeDateLabel(date) : null;
    const to = giver.email?.trim();
    const emailed = Boolean(dateLabel && to && giver.status === 'ACTIVE');
    if (dateLabel && to && emailed) {
      const email = buildGiftPartnerEmail({ to, firstName: giver.firstName, partnerName, dateLabel, appUrl: this.appUrl, changed: true });
      try {
        await this.notifications.deliverBatch([email], `gift-partner-change/${draw.id}/${draw.approvedAt.getTime()}/${giver.id}/${receiver.id}`);
      } catch (err) {
        this.logger.error(`Gift partner change email failed: ${(err as Error).message}`);
        throw new UnprocessableEntityException(`Nothing was changed because the email could not be sent. ${(err as Error).message}`);
      }
    }

    const view = await this.draws.removeFromApproved(draw.id, edit, memberId, actor, now);
    await this.prisma.auditLog.create({
      data: {
        id: randomUUID(), tenantId: this.tenantId, actorId: actor.profileId ?? actor.userId,
        action: REMOVE_ACTION, entity: ENTITY, entityId: draw.id, after: { memberId, ...change, emailed }, createdAt: now,
      },
    });
    return {
      ...view,
      changed: { giverName: `${giver.firstName} ${giver.lastName}`.trim(), receiverName: partnerName, emailed, partnersEmailed: Boolean(lastSend) },
    };
  }

  private lastSend(drawId: string, approvedAt: Date) {
    return this.prisma.auditLog.findFirst({
      where: { tenantId: this.tenantId, entity: ENTITY, entityId: drawId, action: ACTION, createdAt: { gte: approvedAt } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, after: true },
    });
  }
}

/** "2026-12-26" as "Saturday, 26 December 2026", or null when it is not a real day. */
function exchangeDateLabel(date: string): string | null {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  const part = (o: Intl.DateTimeFormatOptions) => day.toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
  return `${part({ weekday: 'long' })}, ${part({ day: 'numeric', month: 'long', year: 'numeric' })}`;
}

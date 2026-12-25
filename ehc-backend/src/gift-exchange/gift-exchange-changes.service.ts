import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GiftDrawStatus, GiftEntryStatus, GiftPairGroup, MemberStatus, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { NotificationsService } from '../notifications/notifications.service';
import { buildGiftPartnerEmail } from '../notifications/templates/gift-partner.email';
import { PrismaService } from '../prisma/prisma.service';
import { applyEdit, GiftExchangeDrawService } from './gift-exchange-draw.service';
import { exchangeDateLabel, GiftExchangeEmailsService } from './gift-exchange-emails.service';
import { insertIntoCircle, removeFromCircle, replaceInCircle, type CircleEdit, type GiftPairLink } from './gift-exchange-pairing';

const ENTITY = 'GiftExchangeDraw';
const ACTIONS = { remove: 'REMOVE_FROM_PAIRS', replace: 'REPLACE_IN_PAIRS', move: 'MOVE_PAIR_GROUP' } as const;

type ApprovedDraw = { id: string; approvedAt: Date; Pairs: GiftPairLink[] };

/**
 * Changes to one member once the pairs are approved: remove, replace, or move
 * between the groups. Only the links around them change, and only the givers
 * whose partner is different are emailed (if partners were emailed at all).
 */
@Injectable()
export class GiftExchangeChangesService {
  private readonly logger = new Logger(GiftExchangeChangesService.name);
  private readonly tenantId: string;
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly draws: GiftExchangeDrawService,
    private readonly emails: GiftExchangeEmailsService,
    private readonly notifications: NotificationsService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.appUrl = config.get('FRONTEND_URL', { infer: true }) ?? 'https://www.everlastinghills.church';
  }

  /** Active members who are not in the pairs, matching every word typed, so a full name works. */
  async candidates(q: string, now = new Date()) {
    const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
    if (words.join('').length < 2) return [];
    const draw = await this.draws.currentDraw(now);
    const inPairs = draw?.Pairs.map((p) => p.giverId) ?? [];
    const members = await this.prisma.member.findMany({
      where: {
        tenantId: this.tenantId,
        status: MemberStatus.ACTIVE,
        id: { notIn: inPairs },
        AND: words.map((w) => ({
          OR: [{ firstName: { contains: w, mode: 'insensitive' as const } }, { lastName: { contains: w, mode: 'insensitive' as const } }],
        })),
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 15,
    });
    return members.map((m) => ({ id: m.id, name: fullName(m) }));
  }

  /** Whoever was buying for the member now buys for the person they had. */
  async remove(actor: AuthUser, memberId: string, now = new Date()) {
    const { draw } = await this.find(memberId, now);
    const edit = this.closeGap(draw, memberId);
    return this.apply(actor, 'remove', draw, [edit], this.leave(actor, memberId, now), { memberId }, now);
  }

  /** The replacement takes the member's exact place, and is signed up for the same group. */
  async replace(actor: AuthUser, memberId: string, replacementId: string, now = new Date()) {
    const { draw, group } = await this.find(memberId, now);
    if (draw.Pairs.some((p) => p.giverId === replacementId)) throw new BadRequestException('That member is already in the pairs. Choose someone who is not.');
    const replacement = await this.prisma.member.findFirst({
      where: { id: replacementId, tenantId: this.tenantId, status: MemberStatus.ACTIVE },
      select: { firstName: true, lastName: true },
    });
    if (!replacement) throw new NotFoundException('The replacement is not an active member.');
    const entry = await this.prisma.giftExchangeEntry.findUnique({ where: { memberId: replacementId }, select: { status: true, picnic: true } });
    const picnic = group === GiftPairGroup.PICNIC;
    if (!picnic && entry?.status === GiftEntryStatus.INTERESTED && entry.picnic) {
      throw new BadRequestException(`${fullName(replacement)} is coming to the picnic, so they can only replace someone in the picnic group.`);
    }
    const joined = {
      status: GiftEntryStatus.INTERESTED, giftExchange: true, picnic, rejectionReason: null, reviewedById: actor.profileId, reviewedAt: now,
    };
    const writes = [
      ...this.leave(actor, memberId, now),
      this.prisma.giftExchangeEntry.upsert({
        where: { memberId: replacementId },
        create: { id: randomUUID(), tenantId: this.tenantId, memberId: replacementId, ...joined },
        update: joined,
      }),
    ];
    return this.apply(actor, 'replace', draw, [replaceInCircle(draw.Pairs, memberId, replacementId)], writes, { memberId, replacementId }, now);
  }

  /** Closes the gap in their old group and slots them into the other one. */
  async move(actor: AuthUser, memberId: string, group: GiftPairGroup, now = new Date()) {
    const { draw, group: from } = await this.find(memberId, now);
    if (from === group) throw new BadRequestException('They are already in that group.');
    const removal = this.closeGap(draw, memberId);
    const insertion = insertIntoCircle(applyEdit(draw.Pairs, removal), group, memberId, null);
    if (!insertion.creates.length) throw new BadRequestException('Nobody is paired in that group yet. Reopen the pairs to change them.');
    const writes = [
      this.prisma.giftExchangeEntry.updateMany({
        where: { tenantId: this.tenantId, memberId },
        data: { giftExchange: true, picnic: group === GiftPairGroup.PICNIC },
      }),
    ];
    return this.apply(actor, 'move', draw, [removal, insertion], writes, { memberId, from, to: group }, now);
  }

  private async find(memberId: string, now: Date): Promise<{ draw: ApprovedDraw; group: GiftPairGroup }> {
    const draw = await this.draws.currentDraw(now);
    if (draw?.status !== GiftDrawStatus.APPROVED || !draw.approvedAt) throw new ConflictException('The pairs are not approved.');
    const mine = draw.Pairs.find((p) => p.giverId === memberId);
    if (!mine) throw new NotFoundException('That member is not in the pairs.');
    return { draw: { id: draw.id, approvedAt: draw.approvedAt, Pairs: draw.Pairs }, group: mine.group };
  }

  private closeGap(draw: ApprovedDraw, memberId: string): CircleEdit {
    const edit = removeFromCircle(draw.Pairs, memberId);
    if (!edit.updates.length) throw new BadRequestException('That would leave the other person without a partner. Replace them instead.');
    return edit;
  }

  /** Their sign-up goes too, so a later reshuffle does not bring them back; a picnic sign-up stays. */
  private leave(actor: AuthUser, memberId: string, now: Date) {
    const entry = { tenantId: this.tenantId, memberId };
    return [
      this.prisma.giftExchangeEntry.updateMany({ where: { ...entry, picnic: true }, data: { giftExchange: false } }),
      this.prisma.giftExchangeEntry.updateMany({
        where: { ...entry, picnic: false },
        data: { status: GiftEntryStatus.REJECTED, rejectionReason: 'You were taken out of the gift exchange.', reviewedById: actor.profileId, reviewedAt: now },
      }),
    ];
  }

  /**
   * Emails first, then saves: if the email fails nothing has changed and the
   * admin can retry. The key counts earlier changes, so a retry never emails
   * twice but a later change back to the same partner still emails.
   */
  private async apply(
    actor: AuthUser, kind: keyof typeof ACTIONS, draw: ApprovedDraw, edits: CircleEdit[],
    writes: Prisma.PrismaPromise<unknown>[], detail: Record<string, string>, now: Date,
  ) {
    const before = new Map(draw.Pairs.map((p) => [p.giverId, p.receiverId]));
    const after = edits.reduce<GiftPairLink[]>((pairs, edit) => applyEdit(pairs, edit), draw.Pairs);
    const changed = after.filter((p) => before.get(p.giverId) !== p.receiverId).sort((a, b) => a.giverId.localeCompare(b.giverId));

    const members = await this.prisma.member.findMany({
      where: { id: { in: [...new Set(changed.flatMap((p) => [p.giverId, p.receiverId]))] }, tenantId: this.tenantId },
      select: { id: true, firstName: true, lastName: true, email: true, status: true },
    });
    const byId = new Map(members.map((m) => [m.id, m]));
    const lastSend = await this.emails.lastSend(draw.id, draw.approvedAt);
    const date = (lastSend?.after as { date?: string } | null)?.date;
    const dateLabel = date ? exchangeDateLabel(date) : null;

    const payloads: ReturnType<typeof buildGiftPartnerEmail>[] = [];
    const changes = changed.map((p) => {
      const giver = byId.get(p.giverId);
      const receiver = byId.get(p.receiverId);
      if (!giver || !receiver) throw new NotFoundException('One of the members no longer exists. Reopen the pairs to change them.');
      const to = giver.email?.trim();
      const emailed = Boolean(dateLabel && to && giver.status === MemberStatus.ACTIVE);
      if (emailed) {
        payloads.push(buildGiftPartnerEmail({
          to: to!, firstName: giver.firstName, partnerName: fullName(receiver), dateLabel: dateLabel!, appUrl: this.appUrl, changed: before.has(p.giverId),
        }));
      }
      return { giverName: fullName(giver), receiverName: fullName(receiver), emailed };
    });

    if (payloads.length) {
      const earlier = await this.prisma.auditLog.count({
        where: { tenantId: this.tenantId, entity: ENTITY, entityId: draw.id, action: { in: Object.values(ACTIONS) } },
      });
      const links = changed.map((p) => `${p.giverId}-${p.receiverId}`).join('/');
      try {
        await this.notifications.deliverBatch(payloads, `gift-change/${draw.id}/${earlier}/${links}`);
      } catch (err) {
        this.logger.error(`Gift partner change emails failed: ${(err as Error).message}`);
        throw new UnprocessableEntityException(`Nothing was changed because the emails could not be sent. ${(err as Error).message}`);
      }
    }

    await this.prisma.$transaction([
      ...edits.flatMap((edit) => this.draws.writeEdit(draw.id, edit)),
      ...writes,
      this.prisma.auditLog.create({
        data: {
          id: randomUUID(), tenantId: this.tenantId, actorId: actor.profileId ?? actor.userId,
          action: ACTIONS[kind], entity: ENTITY, entityId: draw.id, after: { ...detail, emailed: payloads.length }, createdAt: now,
        },
      }),
    ]);
    return { ...(await this.draws.adminView(now)), changes, partnersEmailed: Boolean(lastSend) };
  }
}

const fullName = (m: { firstName: string; lastName: string }) => `${m.firstName} ${m.lastName}`.trim();

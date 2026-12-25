import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GiftDrawStatus, GiftEntryStatus, GiftPairGroup, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { Env } from '../config/env.validation';
import type { AuthUser } from '../auth/types/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { giftExchangeTarget, toLagosIso } from './gift-exchange-target';
import {
  circle, drawPairs, groupOf, inCircleOrder, insertIntoCircle, removeFromCircle, swapReceiver, type CircleEdit, type GiftPairLink,
} from './gift-exchange-pairing';

/** How long after the exchange members still see who they bought for. */
const KEEP_SHOWING_MS = 30 * 24 * 60 * 60 * 1000;

const drawInclude = { Pairs: { select: { id: true, group: true, giverId: true, receiverId: true } } } as const;
type DrawWithPairs = Prisma.GiftExchangeDrawGetPayload<{ include: typeof drawInclude }>;

/**
 * Gift exchange pairing. Admins control the countdown and explicitly shuffle
 * sign-ups into one-way circles. They can then edit and approve the pairs.
 * Members only see who they buy for once it is approved.
 */
@Injectable()
export class GiftExchangeDrawService {
  private readonly tenantId: string;
  private readonly targetOverride?: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.targetOverride = config.get('GIFT_EXCHANGE_TARGET_DATE', { infer: true }) || undefined;
  }

  /**
   * The configured draw, or the previous draw briefly after the default annual
   * exchange. Countdown expiry never creates a draw by itself.
   */
  async currentDraw(now = new Date()): Promise<DrawWithPairs | null> {
    const control = await this.prisma.giftExchangeControl.findUnique({
      where: { tenantId: this.tenantId },
      select: { targetDate: true },
    });
    const targetDate = control?.targetDate ?? giftExchangeTarget(now, this.targetOverride);
    const active = await this.prisma.giftExchangeDraw.findUnique({
      where: { tenantId_targetDate: { tenantId: this.tenantId, targetDate } },
      include: drawInclude,
    });
    if (active || control) return active;
    return this.prisma.giftExchangeDraw.findFirst({
      where: { tenantId: this.tenantId, targetDate: { lte: now, gte: new Date(now.getTime() - KEEP_SHOWING_MS) } },
      orderBy: { targetDate: 'desc' },
      include: drawInclude,
    });
  }

  /** Shared countdown target, or the legacy annual date before an admin sets one. */
  async targetDate(now = new Date()): Promise<Date> {
    const control = await this.prisma.giftExchangeControl.findUnique({
      where: { tenantId: this.tenantId },
      select: { targetDate: true },
    });
    return control?.targetDate ?? giftExchangeTarget(now, this.targetOverride);
  }

  /** Start or restart the shared countdown at three hours from now. */
  async startCountdown(actor: AuthUser, now = new Date()) {
    await this.saveTarget(new Date(now.getTime() + 3 * 60 * 60 * 1000), actor.profileId ?? actor.userId);
    return this.adminView(now);
  }

  /** Change the countdown deadline before pairs have been generated. */
  async setTarget(actor: AuthUser, targetDate: Date, now = new Date()) {
    if (!Number.isFinite(targetDate.getTime()) || targetDate <= now) {
      throw new BadRequestException('Choose a countdown deadline in the future.');
    }
    const currentTarget = await this.targetDate(now);
    const draw = await this.prisma.giftExchangeDraw.findUnique({
      where: { tenantId_targetDate: { tenantId: this.tenantId, targetDate: currentTarget } },
      select: { id: true },
    });
    if (draw) throw new ConflictException('Pairs have already been shuffled. Adjust the pairs or start a new countdown.');
    await this.saveTarget(targetDate, actor.profileId ?? actor.userId);
    return this.adminView(now);
  }

  /** Stop the countdown now and make a draft draw for the active sign-ups. */
  async shuffleNow(actor: AuthUser, now = new Date()) {
    const targetDate = await this.targetDate(now);
    const existing = await this.prisma.giftExchangeDraw.findUnique({
      where: { tenantId_targetDate: { tenantId: this.tenantId, targetDate } },
      include: drawInclude,
    });
    if (existing?.status === GiftDrawStatus.APPROVED) {
      throw new ConflictException('The draw is approved. Reopen it before reshuffling.');
    }
    if (existing) {
      await this.redo();
    } else {
      const immediate = new Date(Math.floor(now.getTime() / 1000) * 1000);
      await this.saveTarget(immediate, actor.profileId ?? actor.userId);
      await this.ensureDraw(immediate);
    }
    return this.adminView(now);
  }

  private saveTarget(targetDate: Date, updatedBy: string) {
    return this.prisma.giftExchangeControl.upsert({
      where: { tenantId: this.tenantId },
      create: { id: randomUUID(), tenantId: this.tenantId, targetDate, updatedBy },
      update: { targetDate, updatedBy },
    });
  }

  /** Sign-ups stay open until the admins approve the pairs; after that nobody can join, change or withdraw. */
  async registrationOpen(now = new Date()): Promise<boolean> {
    const draw = await this.currentDraw(now);
    return draw?.status !== GiftDrawStatus.APPROVED;
  }

  /**
   * Keeps a draft draw in step with one member's sign-up: joining slots them into
   * their group's circle, withdrawing (or being rejected) closes the gap, and
   * switching group moves them. Only one or two links change, so the admins' own
   * changes stay. Before the admin shuffles there is no draw; once approved it is locked.
   */
  async syncMember(memberId: string, now = new Date()) {
    const draw = await this.currentDraw(now);
    if (!draw || draw.status !== GiftDrawStatus.DRAFT) return;
    const entry = await this.prisma.giftExchangeEntry.findUnique({ where: { memberId }, select: { status: true, giftExchange: true, picnic: true } });
    const want = entry?.status === GiftEntryStatus.INTERESTED && entry.giftExchange ? groupOf(entry) : null;
    const mine = draw.Pairs.find((p) => p.giverId === memberId);
    if ((mine?.group ?? null) === want) return;

    const removal = mine ? removeFromCircle(draw.Pairs, memberId) : null;
    const left = removal ? applyEdit(draw.Pairs, removal) : draw.Pairs;
    let insertion: CircleEdit | null = null;
    if (want) {
      // Someone alone in an empty group (not in the draw) can partner the newcomer.
      const paired = new Set(left.map((p) => p.giverId));
      const going = await this.goingEntries();
      const lone = going.find((e) => e.memberId !== memberId && groupOf(e) === want && !paired.has(e.memberId))?.memberId ?? null;
      insertion = insertIntoCircle(left, want, memberId, lone);
    }
    await this.prisma.$transaction([
      ...(removal ? this.writeEdit(draw.id, removal) : []),
      ...(insertion ? this.writeEdit(draw.id, insertion) : []),
    ]);
  }

  private writeEdit(drawId: string, edit: CircleEdit) {
    return [
      ...(edit.deletes.length ? [this.prisma.giftExchangePair.deleteMany({ where: { drawId, giverId: { in: edit.deletes } } })] : []),
      ...edit.updates.map((u) =>
        this.prisma.giftExchangePair.update({ where: { drawId_giverId: { drawId, giverId: u.giverId } }, data: { receiverId: u.receiverId } })),
      ...(edit.creates.length ? [this.prisma.giftExchangePair.createMany({ data: edit.creates.map((c) => ({ id: randomUUID(), drawId, ...c })) })] : []),
    ];
  }

  /** For the member card: whether pairing has happened, and (once approved) who they buy for. */
  async forMember(memberId: string, now = new Date()) {
    const draw = await this.currentDraw(now);
    if (!draw) return { pairing: null, buyingFor: null };
    if (draw.status !== GiftDrawStatus.APPROVED) return { pairing: 'PENDING' as const, buyingFor: null };
    const mine = draw.Pairs.find((p) => p.giverId === memberId);
    if (!mine) return { pairing: 'APPROVED' as const, buyingFor: null };
    const m = await this.prisma.member.findUnique({ where: { id: mine.receiverId }, select: { firstName: true, lastName: true, photoUrl: true } });
    return {
      pairing: 'APPROVED' as const,
      buyingFor: m ? { name: `${m.firstName} ${m.lastName}`.trim(), photoUrl: m.photoUrl ?? null } : null,
    };
  }

  /** The admin's view: the draw with names, who signed up since, and who left since. */
  async adminView(now = new Date()) {
    const opensAt = toLagosIso(await this.targetDate(now));
    const draw = await this.currentDraw(now);
    if (!draw) return { opensAt, draw: null };

    const going = await this.goingEntries();
    const goingGroup = new Map(going.map((e) => [e.memberId, groupOf(e)]));
    const inDraw = new Set(draw.Pairs.flatMap((p) => [p.giverId, p.receiverId]));
    const ids = [...new Set([...inDraw, ...going.map((e) => e.memberId)])];
    const members = await this.prisma.member.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } });
    const nameOf = new Map(members.map((m) => [m.id, `${m.firstName} ${m.lastName}`.trim()]));
    const name = (id: string) => nameOf.get(id) ?? 'Removed member';

    const groups = [GiftPairGroup.GIFT_ONLY, GiftPairGroup.PICNIC].map((group) => ({
      group,
      pairs: inCircleOrder(draw.Pairs.filter((p) => p.group === group)).map((p) => ({
        giverId: p.giverId,
        giverName: name(p.giverId),
        receiverId: p.receiverId,
        receiverName: name(p.receiverId),
      })),
    }));

    return {
      opensAt,
      draw: {
        id: draw.id,
        status: draw.status,
        targetDate: toLagosIso(draw.targetDate),
        createdAt: draw.createdAt.toISOString(),
        approvedAt: draw.approvedAt?.toISOString() ?? null,
        groups,
        // Signed up (or switched group) after the draw, or alone in their group: not buying for anyone.
        notInDraw: going
          .filter((e) => !draw.Pairs.some((p) => p.giverId === e.memberId && p.group === goingGroup.get(e.memberId)))
          .map((e) => ({ memberId: e.memberId, name: name(e.memberId), group: groupOf(e) })),
        // In the draw but withdrew, were rejected, or switched group since.
        noLongerIn: [...inDraw]
          .filter((id) => {
            const g = goingGroup.get(id);
            return !g || !draw.Pairs.some((p) => p.giverId === id && p.group === g);
          })
          .map((id) => ({ memberId: id, name: name(id) })),
      },
    };
  }

  /** Redraws one group, or both, from who is signed up now. Draft only. */
  async redo(group?: GiftPairGroup) {
    const draw = await this.draftOrThrow();
    const going = await this.goingEntries();
    const groups = group ? [group] : [GiftPairGroup.GIFT_ONLY, GiftPairGroup.PICNIC];
    const pairs = groups.flatMap((g) => circle(g, going.filter((e) => groupOf(e) === g).map((e) => e.memberId)).pairs);
    await this.prisma.$transaction([
      this.prisma.giftExchangePair.deleteMany({ where: { drawId: draw.id, group: { in: groups } } }),
      this.prisma.giftExchangePair.createMany({ data: pairs.map((p) => ({ id: randomUUID(), drawId: draw.id, ...p })) }),
    ]);
    return this.adminView();
  }

  /** Changes who a member buys for; whoever was buying for that person takes the member's old receiver. Draft only. */
  async setReceiver(giverId: string, receiverId: string) {
    const draw = await this.draftOrThrow();
    const res = swapReceiver(draw.Pairs, giverId, receiverId);
    if ('error' in res) throw new BadRequestException(res.error);
    await this.prisma.$transaction(
      res.changes.map((c) =>
        this.prisma.giftExchangePair.update({ where: { drawId_giverId: { drawId: draw.id, giverId: c.giverId } }, data: { receiverId: c.receiverId } }),
      ),
    );
    return this.adminView();
  }

  /**
   * Takes a member out of an approved draw and closes the gap, leaving every
   * other pair as it is. Their sign-up goes too, so a later reshuffle does not
   * bring them back; a picnic sign-up stays.
   */
  async removeFromApproved(drawId: string, edit: CircleEdit, memberId: string, actor: AuthUser, now = new Date()) {
    const entry = { tenantId: this.tenantId, memberId };
    await this.prisma.$transaction([
      ...this.writeEdit(drawId, edit),
      this.prisma.giftExchangeEntry.updateMany({ where: { ...entry, picnic: true }, data: { giftExchange: false } }),
      this.prisma.giftExchangeEntry.updateMany({
        where: { ...entry, picnic: false },
        data: { status: GiftEntryStatus.REJECTED, rejectionReason: 'You were taken out of the gift exchange.', reviewedById: actor.profileId, reviewedAt: now },
      }),
    ]);
    return this.adminView(now);
  }

  /** Locks the draw and lets members see who they buy for. */
  async approve(actor: AuthUser) {
    const draw = await this.draftOrThrow();
    if (draw.Pairs.length === 0) throw new BadRequestException('There are no pairs to approve yet.');
    if (draw.Pairs.some((p) => p.giverId === p.receiverId)) throw new BadRequestException('Someone is buying for themselves. Change that pair first.');
    await this.prisma.giftExchangeDraw.update({
      where: { id: draw.id },
      data: { status: GiftDrawStatus.APPROVED, approvedById: actor.profileId, approvedAt: new Date() },
    });
    return this.adminView();
  }

  /** Back to draft so pairs can be changed again; members stop seeing their match until it is approved again. */
  async reopen() {
    const draw = await this.currentDraw();
    if (!draw) throw new NotFoundException('There is no draw yet. Shuffle the members to start pairing.');
    if (draw.status !== GiftDrawStatus.APPROVED) throw new ConflictException('The draw is not approved.');
    await this.prisma.giftExchangeDraw.update({ where: { id: draw.id }, data: { status: GiftDrawStatus.DRAFT, approvedById: null, approvedAt: null } });
    return this.adminView();
  }

  private async draftOrThrow() {
    const draw = await this.currentDraw();
    if (!draw) throw new NotFoundException('There is no draw yet. Shuffle the members to start pairing.');
    if (draw.status !== GiftDrawStatus.DRAFT) throw new ConflictException('The draw is approved. Reopen it to make changes.');
    return draw;
  }

  /** Makes this exchange's draw from who is signed up, unless it exists. Concurrent first asks settle on one draw. */
  private async ensureDraw(targetDate: Date): Promise<DrawWithPairs> {
    const where = { tenantId_targetDate: { tenantId: this.tenantId, targetDate } };
    const existing = await this.prisma.giftExchangeDraw.findUnique({ where, include: drawInclude });
    if (existing) return existing;
    const { pairs } = drawPairs(await this.goingEntries());
    try {
      return await this.prisma.giftExchangeDraw.create({
        data: {
          id: randomUUID(),
          tenantId: this.tenantId,
          targetDate,
          Pairs: { create: pairs.map((p: GiftPairLink) => ({ id: randomUUID(), ...p })) },
        },
        include: drawInclude,
      });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
      return this.prisma.giftExchangeDraw.findUniqueOrThrow({ where, include: drawInclude });
    }
  }

  /** Members still in the gift exchange (the picnic includes it). */
  private goingEntries() {
    return this.prisma.giftExchangeEntry.findMany({
      where: { tenantId: this.tenantId, status: GiftEntryStatus.INTERESTED, giftExchange: true },
      select: { memberId: true, picnic: true },
      orderBy: { createdAt: 'asc' },
    });
  }
}

/** The pairs after an edit, as the database will hold them. */
function applyEdit<T extends GiftPairLink>(pairs: readonly T[], edit: CircleEdit): GiftPairLink[] {
  return [
    ...pairs
      .filter((p) => !edit.deletes.includes(p.giverId))
      .map((p) => ({ group: p.group, giverId: p.giverId, receiverId: edit.updates.find((u) => u.giverId === p.giverId)?.receiverId ?? p.receiverId })),
    ...edit.creates,
  ];
}

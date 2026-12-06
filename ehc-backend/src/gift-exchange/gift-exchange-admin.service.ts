import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GiftEntryStatus } from '@prisma/client';
import type { Env } from '../config/env.validation';
import type { AuthUser } from '../auth/types/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { giftExchangeTarget, toLagosIso } from './gift-exchange-target';
import { GiftActivity } from './dto/gift-exchange-admin.dto';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';

/** The admin side of the gift exchange & picnic: who signed up for what, and rejecting or reinstating an entry. */
@Injectable()
export class GiftExchangeAdminService {
  private readonly tenantId: string;
  private readonly targetOverride?: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
    private readonly draws: GiftExchangeDrawService,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.targetOverride = config.get('GIFT_EXCHANGE_TARGET_DATE', { infer: true }) || undefined;
  }

  async list(status?: GiftEntryStatus, activity?: GiftActivity) {
    const where = {
      tenantId: this.tenantId,
      ...(status ? { status } : {}),
      ...(activity === GiftActivity.GIFT_EXCHANGE ? { giftExchange: true } : {}),
      ...(activity === GiftActivity.PICNIC ? { picnic: true } : {}),
    };
    const going = { tenantId: this.tenantId, status: GiftEntryStatus.INTERESTED };
    const [entries, grouped, giftExchange, picnic] = await Promise.all([
      this.prisma.giftExchangeEntry.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, memberId: true, status: true, giftExchange: true, picnic: true, rejectionReason: true, reviewedAt: true, createdAt: true,
          Member: { select: { firstName: true, lastName: true, email: true, phone: true } },
        },
      }),
      this.prisma.giftExchangeEntry.groupBy({ by: ['status'], where: { tenantId: this.tenantId }, _count: { _all: true } }),
      // Per-activity counts are of people still in (not rejected).
      this.prisma.giftExchangeEntry.count({ where: { ...going, giftExchange: true } }),
      this.prisma.giftExchangeEntry.count({ where: { ...going, picnic: true } }),
    ]);
    const countOf = (s: GiftEntryStatus) => grouped.find((g) => g.status === s)?._count._all ?? 0;
    return {
      targetDate: toLagosIso(giftExchangeTarget(new Date(), this.targetOverride)),
      counts: {
        INTERESTED: countOf(GiftEntryStatus.INTERESTED),
        REJECTED: countOf(GiftEntryStatus.REJECTED),
        total: grouped.reduce((n, g) => n + g._count._all, 0),
        giftExchange,
        picnic,
      },
      entries: entries.map(({ Member, ...e }) => ({
        ...e,
        name: `${Member.firstName} ${Member.lastName}`.trim(),
        email: Member.email,
        phone: Member.phone,
      })),
    };
  }

  async reject(actor: AuthUser, id: string, reason?: string) {
    const memberId = await this.findOrThrow(id);
    const res = await this.prisma.giftExchangeEntry.update({
      where: { id },
      data: { status: GiftEntryStatus.REJECTED, rejectionReason: reason?.trim() || null, reviewedById: actor.profileId, reviewedAt: new Date() },
      select: { id: true, status: true, rejectionReason: true, reviewedAt: true },
    });
    // While the pairs are a draft, a rejected member leaves their circle.
    await this.draws.syncMember(memberId);
    return res;
  }

  async reinstate(actor: AuthUser, id: string) {
    const memberId = await this.findOrThrow(id);
    const res = await this.prisma.giftExchangeEntry.update({
      where: { id },
      data: { status: GiftEntryStatus.INTERESTED, rejectionReason: null, reviewedById: actor.profileId, reviewedAt: new Date() },
      select: { id: true, status: true, rejectionReason: true, reviewedAt: true },
    });
    await this.draws.syncMember(memberId);
    return res;
  }

  /** The entry's member id, or 404. */
  private async findOrThrow(id: string): Promise<string> {
    const entry = await this.prisma.giftExchangeEntry.findFirst({ where: { id, tenantId: this.tenantId }, select: { memberId: true } });
    if (!entry) throw new NotFoundException('Gift exchange entry not found');
    return entry.memberId;
  }
}

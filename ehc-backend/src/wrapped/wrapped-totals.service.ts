import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { AwardTotals } from './wrapped.types';
import { yearBounds } from './wrapped-stats';

/** Church-wide totals are worked out at most once per 10 minutes per year. */
export const WRAPPED_CACHE_MS = 600_000;

/** Reading plan days are stored as local dates: bound them by calendar date, not instant. */
const dateBounds = (year: number) => ({ gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) });

/**
 * Each active member's figure for each award, for one year up to now: services
 * attended, sermon minutes, reading plan days, books finished. Super admins are left out.
 */
@Injectable()
export class WrappedTotalsService {
  private readonly tenantId: string;
  private readonly cache = new Map<number, { at: number; totals: AwardTotals }>();

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async forYear(year: number, now: Date): Promise<AwardTotals> {
    const hit = this.cache.get(year);
    if (hit && Date.now() - hit.at < WRAPPED_CACHE_MS) return hit.totals;
    const totals = await this.compute(year, now);
    this.cache.set(year, { at: Date.now(), totals });
    return totals;
  }

  private async compute(year: number, now: Date): Promise<AwardTotals> {
    const { start, end } = yearBounds(year);
    const until = now < end ? now : end;
    const tenantId = this.tenantId;
    const [members, attendance, listening, plan, books] = await Promise.all([
      // Anyone who is or ever was a super admin (system and test accounts included) is left out.
      this.prisma.member.findMany({
        where: { tenantId, status: 'ACTIVE', Profile: { RoleGrantOf: { none: { role: 'SUPER_ADMIN' } } } },
        select: { id: true, profileId: true },
      }),
      this.prisma.attendanceRecord.groupBy({
        by: ['memberId'],
        where: { tenantId, present: true, Service: { scheduledAt: { gte: start, lte: until }, cancelledAt: null } },
        _count: { _all: true },
      }),
      this.prisma.listenProgress.groupBy({
        by: ['memberId'],
        where: { tenantId, positionSec: { gt: 0 }, updatedAt: { gte: start, lt: end } },
        _sum: { positionSec: true },
      }),
      this.prisma.memberPlanProgress.groupBy({
        by: ['profileId'],
        where: { tenantId, completedOn: dateBounds(year) },
        _count: { _all: true },
      }),
      this.prisma.memberBookRead.groupBy({
        by: ['memberId'],
        where: { tenantId, readAt: { gte: start, lt: end } },
        _count: { _all: true },
      }),
    ]);

    const active = new Set(members.map((m) => m.id));
    const memberOfProfile = new Map(members.map((m) => [m.profileId, m.id]));
    const keep = (rows: { id: string | undefined; value: number }[]) =>
      new Map(rows.filter((r): r is { id: string; value: number } => !!r.id && active.has(r.id) && r.value > 0).map((r) => [r.id, r.value]));

    return {
      FAITHFUL: keep(attendance.map((r) => ({ id: r.memberId, value: r._count._all }))),
      LISTENER: keep(listening.map((r) => ({ id: r.memberId, value: Math.round((r._sum.positionSec ?? 0) / 60) }))),
      IN_THE_WORD: keep(plan.map((r) => ({ id: memberOfProfile.get(r.profileId), value: r._count._all }))),
      BOOKWORM: keep(books.map((r) => ({ id: r.memberId, value: r._count._all }))),
    };
  }
}

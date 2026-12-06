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
 * attended, sermon minutes, reading plan days, books finished, articles written
 * this year, comments this year on their most-commented article, and likes on
 * their most-loved article of the year. Super admins are left out.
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
    const [members, attendance, listening, plan, books, articles] = await Promise.all([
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
      // Every published article, with the comments it drew this year.
      this.prisma.memberArticle.findMany({
        where: { tenantId, status: 'PUBLISHED' },
        select: { authorId: true, likeCount: true, publishedAt: true, _count: { select: { Comments: { where: { createdAt: { gte: start, lt: end } } } } } },
      }),
    ]);

    const active = new Set(members.map((m) => m.id));
    const memberOfProfile = new Map(members.map((m) => [m.profileId, m.id]));
    const keep = (rows: { id: string | undefined; value: number }[]) =>
      new Map(rows.filter((r): r is { id: string; value: number } => !!r.id && active.has(r.id) && r.value > 0).map((r) => [r.id, r.value]));

    const written = new Map<string, number>();
    const comments = new Map<string, number>();
    const bestLikes = new Map<string, number>();
    for (const a of articles) {
      const id = memberOfProfile.get(a.authorId);
      if (!id) continue;
      // The member's single most-commented article this year.
      comments.set(id, Math.max(comments.get(id) ?? 0, a._count.Comments));
      if (!a.publishedAt || a.publishedAt < start || a.publishedAt >= end) continue;
      written.set(id, (written.get(id) ?? 0) + 1);
      bestLikes.set(id, Math.max(bestLikes.get(id) ?? 0, a.likeCount));
    }
    const rows = (m: Map<string, number>) => [...m].map(([id, value]) => ({ id, value }));

    return {
      TOP_WRITER: keep(rows(written)),
      MOST_COMMENTED: keep(rows(comments)),
      BEST_ARTICLE: keep(rows(bestLikes)),
      FAITHFUL: keep(attendance.map((r) => ({ id: r.memberId, value: r._count._all }))),
      LISTENER: keep(listening.map((r) => ({ id: r.memberId, value: Math.round((r._sum.positionSec ?? 0) / 60) }))),
      IN_THE_WORD: keep(plan.map((r) => ({ id: memberOfProfile.get(r.profileId), value: r._count._all }))),
      BOOKWORM: keep(books.map((r) => ({ id: r.memberId, value: r._count._all }))),
    };
  }
}

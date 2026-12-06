import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceType } from '@prisma/client';
import type { Env } from '../config/env.validation';
import type { AuthUser } from '../auth/types/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { WrappedTotalsService } from './wrapped-totals.service';
import { bestMonth, lagosMonth, longestRun, pickWinners, topPercent, wrappedYear, yearBounds } from './wrapped-stats';
import { AWARDS, type AwardKey, type WrappedAward, type WrappedGathering, type WrappedResponse, type WrappedWord } from './wrapped.types';

const NO_MEMBER = '__no-member__';

const CLOSED: WrappedResponse = { open: false, year: null, member: null, gathering: null, word: null, church: null, awards: [] };

const sum = (m: Map<string, number>) => [...m.values()].reduce((n, v) => n + v, 0);

/** The sermon speaker or series with most listening, or null. */
function topBy(rows: { key: string | null; sec: number }[]): string | null {
  const sums = new Map<string, number>();
  for (const r of rows) if (r.key) sums.set(r.key, (sums.get(r.key) ?? 0) + r.sec);
  let best: string | null = null;
  for (const [k, v] of sums) if (best === null || v > sums.get(best)!) best = k;
  return best;
}

/**
 * A member's Year Wrapped, calculated live: their Gathering and Word figures,
 * and the four awards with the church's winners (names and photos) and where
 * the member placed. Open 1 December to 31 January.
 */
@Injectable()
export class WrappedService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
    private readonly totals: WrappedTotalsService,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async me(actor: AuthUser, now = new Date()): Promise<WrappedResponse> {
    const year = wrappedYear(now);
    if (year === null) return CLOSED;
    const { start, end } = yearBounds(year);
    const until = now < end ? now : end;
    const tenantId = this.tenantId;
    const memberId = actor.memberId;

    const [totals, held, me, attended, listens] = await Promise.all([
      this.totals.forYear(year, now),
      this.prisma.service.findMany({
        where: { tenantId, scheduledAt: { gte: start, lte: until }, cancelledAt: null },
        orderBy: { scheduledAt: 'asc' },
        select: { id: true },
      }),
      memberId ? this.prisma.member.findUnique({ where: { id: memberId }, select: { firstName: true, photoUrl: true, profileId: true } }) : null,
      // No member record: an id nobody has, so the member's own queries find nothing.
      this.prisma.attendanceRecord.findMany({
        where: { tenantId, memberId: memberId ?? NO_MEMBER, present: true, Service: { scheduledAt: { gte: start, lte: until }, cancelledAt: null } },
        select: { serviceId: true, Service: { select: { scheduledAt: true, serviceType: true } } },
      }),
      this.prisma.listenProgress.findMany({
        where: { tenantId, memberId: memberId ?? NO_MEMBER, positionSec: { gt: 0 }, updatedAt: { gte: start, lt: end } },
        select: { positionSec: true, completed: true, Sermon: { select: { title: true, speaker: true, series: true, thumbnailUrl: true } } },
      }),
    ]);

    const heldIds = held.map((s) => s.id);
    const heldSet = new Set(heldIds);
    const came = attended.filter((a) => heldSet.has(a.serviceId));
    const gathering: WrappedGathering = {
      attended: came.length,
      held: heldIds.length,
      longestRun: longestRun(heldIds, new Set(came.map((a) => a.serviceId))),
      bestMonth: bestMonth(came.map((a) => a.Service.scheduledAt)),
      sunday: came.filter((a) => a.Service.serviceType === ServiceType.SUNDAY).length,
      midweek: came.filter((a) => a.Service.serviceType !== ServiceType.SUNDAY).length,
      byMonth: Array.from({ length: 12 }, (_, m) => came.filter((a) => lagosMonth(a.Service.scheduledAt) === m).length),
      firstService: came.length ? new Date(Math.min(...came.map((a) => a.Service.scheduledAt.getTime()))).toISOString() : null,
    };

    const dates = { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) };
    const [planDays, booksRead] = me
      ? await Promise.all([
          this.prisma.memberPlanProgress.count({ where: { tenantId, profileId: me.profileId, completedOn: dates } }),
          this.prisma.memberBookRead.count({ where: { tenantId, memberId: memberId!, readAt: { gte: start, lt: end } } }),
        ])
      : [0, 0];
    const word: WrappedWord = {
      sermonsStarted: listens.length,
      sermonsFinished: listens.filter((l) => l.completed).length,
      minutes: Math.round(listens.reduce((n, l) => n + l.positionSec, 0) / 60),
      topSpeaker: topBy(listens.map((l) => ({ key: l.Sermon.speaker, sec: l.positionSec }))),
      topSeries: topBy(listens.map((l) => ({ key: l.Sermon.series, sec: l.positionSec }))),
      planDays,
      booksRead,
      topSermons: [...listens].sort((a, b) => b.positionSec - a.positionSec).slice(0, 3).map((l) => ({
        title: l.Sermon.title, speaker: l.Sermon.speaker, thumbnailUrl: l.Sermon.thumbnailUrl ?? null,
        minutes: Math.max(1, Math.round(l.positionSec / 60)),
      })),
    };

    // The member's own figures come from the same numbers as their slides.
    const mine: Record<AwardKey, number> = {
      FAITHFUL: gathering.attended, LISTENER: word.minutes, IN_THE_WORD: word.planDays, BOOKWORM: word.booksRead,
    };
    const awards = await this.awards(totals, memberId, mine);
    return {
      open: true,
      year,
      member: me ? { firstName: me.firstName, photoUrl: me.photoUrl ?? null } : null,
      gathering,
      word,
      church: {
        people: totals.FAITHFUL.size, checkIns: sum(totals.FAITHFUL), minutes: sum(totals.LISTENER),
        planDays: sum(totals.IN_THE_WORD), books: sum(totals.BOOKWORM),
      },
      awards,
    };
  }

  private async awards(totals: Awaited<ReturnType<WrappedTotalsService['forYear']>>, memberId: string | null, mine: Record<AwardKey, number>): Promise<WrappedAward[]> {
    const picks = AWARDS.map((a) => ({ ...a, pick: pickWinners(totals[a.key]) }));
    const ids = [...new Set(picks.flatMap((p) => p.pick?.ids ?? []))];
    const people = ids.length
      ? await this.prisma.member.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true, photoUrl: true } })
      : [];
    const byId = new Map(people.map((p) => [p.id, p]));

    return picks.map(({ key, title, unit, pick }) => {
      const value = memberId ? mine[key] : 0;
      // Everyone's figure, with the member's own as their slides show it.
      const all = new Map(totals[key]);
      if (memberId) all.set(memberId, value);
      return {
        key,
        title,
        unit,
        winners: (pick?.ids ?? []).flatMap((id) => {
          const p = byId.get(id);
          return p ? [{ name: `${p.firstName} ${p.lastName}`.trim(), photoUrl: p.photoUrl ?? null, value: pick!.value }] : [];
        }),
        othersCount: pick?.othersCount ?? 0,
        mine: { value, topPercent: topPercent(value, [...all.values()].filter((v) => v > 0)) },
      };
    });
  }
}

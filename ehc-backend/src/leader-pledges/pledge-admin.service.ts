import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type PledgeCampaign } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { CampaignInput } from './leader-pledges.schema';
import { PledgeEligibilityService } from './pledge-eligibility.service';
import { dueDateFor, lagosMonth, lagosToday, monthStatus, toKobo } from './pledge-months';

const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

interface PledgeRow {
  id: string;
  profileId: string;
  status: string;
  monthlyAmountKobo: bigint | null;
  dueDay: number | null;
  termStatus: string | null;
  receivedKobo: bigint;
  totalGivenKobo: bigint;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  startMonth: string;
}

/**
 * The Pastor's and Admin's view of leaders' pledges: campaigns and their
 * monthly target, how much of it pledges cover, what came in each month, who
 * is behind and who has not pledged. Every sum is worked out in SQL.
 */
@Injectable()
export class PledgeAdminService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility: PledgeEligibilityService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  // ── Campaigns ──────────────────────────────────────────────────────────────

  async campaigns() {
    const rows = await this.prisma.pledgeCampaign.findMany({ where: { tenantId: this.tenantId }, orderBy: { createdAt: 'desc' } });
    return rows.map(campaignView);
  }

  async createCampaign(input: CampaignInput, actor: AuthUser) {
    const row = await this.prisma.pledgeCampaign.create({
      data: { id: randomUUID(), tenantId: this.tenantId, ...this.campaignData(input), createdById: actor.profileId },
    });
    return campaignView(row);
  }

  async updateCampaign(id: string, input: CampaignInput) {
    const existing = await this.campaignOrThrow(id);
    if (existing.status === 'CLOSED') throw new BadRequestException('A closed campaign cannot be changed');
    return campaignView(await this.prisma.pledgeCampaign.update({ where: { id }, data: this.campaignData(input) }));
  }

  async activateCampaign(id: string) {
    const existing = await this.campaignOrThrow(id);
    if (existing.status === 'CLOSED') throw new BadRequestException('A closed campaign cannot be reopened');
    try {
      return campaignView(await this.prisma.pledgeCampaign.update({ where: { id }, data: { status: 'ACTIVE' } }));
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') {
        throw new ConflictException('Another campaign is active. Close it first.');
      }
      throw error;
    }
  }

  async closeCampaign(id: string) {
    await this.campaignOrThrow(id);
    return campaignView(await this.prisma.pledgeCampaign.update({ where: { id }, data: { status: 'CLOSED' } }));
  }

  private campaignData(input: CampaignInput) {
    return {
      title: input.title,
      description: input.description,
      targetMonthlyKobo: input.targetMonthly ? toKobo(input.targetMonthly) : null,
      minPledgeKobo: toKobo(input.minPledge),
      startMonth: input.startMonth,
      endMonth: input.endMonth,
    };
  }

  private async campaignOrThrow(id: string) {
    const row = await this.prisma.pledgeCampaign.findFirst({ where: { id, tenantId: this.tenantId } });
    if (!row) throw new NotFoundException('That campaign was not found');
    return row;
  }

  /** The campaign asked for, else the active one, else the most recent. */
  private async pick(campaignId?: string) {
    if (campaignId) return this.campaignOrThrow(campaignId);
    return (
      (await this.prisma.pledgeCampaign.findFirst({ where: { tenantId: this.tenantId, status: 'ACTIVE' } })) ??
      (await this.prisma.pledgeCampaign.findFirst({ where: { tenantId: this.tenantId }, orderBy: { createdAt: 'desc' } }))
    );
  }

  // ── Overview ───────────────────────────────────────────────────────────────

  /** One month of a campaign: coverage of the target, money in, each leader's standing, and who has not pledged. */
  async overview(query: { month?: string; campaignId?: string }, now = new Date()) {
    const campaign = await this.pick(query.campaignId);
    if (!campaign) return { campaign: null };
    // Opens on this month, or on the campaign's first month while it has not begun.
    const current = lagosMonth(now);
    const month = query.month ?? (current < campaign.startMonth ? campaign.startMonth : current);
    const today = lagosToday(now);
    const [rows, totals, eligible, summary] = await Promise.all([
      this.pledgeRows(campaign.id, month),
      this.totals(campaign.id, month),
      this.eligibility.listEligible(),
      this.allTime(campaign, now),
    ]);

    const target = campaign.targetMonthlyKobo === null ? null : n(campaign.targetMonthlyKobo);
    const pledged = n(totals.expected);
    const pledgedIds = new Set(rows.filter((r) => r.status !== 'CANCELLED').map((r) => r.profileId));
    return {
      campaign: campaignView(campaign),
      month,
      headline: {
        targetMonthlyKobo: target,
        pledgedMonthlyKobo: pledged,
        // No target, no gap: the page shows what is pledged and received.
        gapKobo: target === null ? null : target - pledged,
        percentCovered: target ? Math.round((pledged / target) * 1000) / 10 : null,
        leadersPledged: pledgedIds.size,
        leadersPaying: n(totals.pledgers),
        leadersEligible: eligible.length,
      },
      summary,
      thisMonth: { expectedKobo: pledged, receivedKobo: n(totals.received), outstandingKobo: n(totals.outstanding) },
      pledges: rows.map((r) => {
        const expected = r.termStatus === 'ACTIVE' ? (r.monthlyAmountKobo ?? 0n) : 0n;
        const dueDate = r.dueDay ? dueDateFor(month, r.dueDay) : null;
        return {
          id: r.id,
          profileId: r.profileId,
          name: `${r.firstName ?? ''} ${r.lastName ?? ''}`.trim() || 'Leader',
          email: r.email,
          phone: r.phone,
          pledgeStatus: r.status,
          startMonth: r.startMonth,
          monthlyAmountKobo: n(r.monthlyAmountKobo),
          dueDay: r.dueDay,
          dueDate,
          expectedKobo: n(expected),
          receivedKobo: n(r.receivedKobo),
          totalGivenKobo: n(r.totalGivenKobo),
          status: dueDate ? monthStatus(expected, r.receivedKobo, dueDate, today) : 'NONE',
        };
      }),
      notPledged: eligible.filter((l) => !pledgedIds.has(l.profileId)).map((l) => ({ profileId: l.profileId, name: l.name })),
    };
  }

  /** Every month of the campaign so far (and up to its end, if set): expected against received. */
  async history(query: { campaignId?: string }, now = new Date()) {
    const campaign = await this.pick(query.campaignId);
    if (!campaign) return { campaign: null, months: [] };
    const current = lagosMonth(now);
    const last = campaign.endMonth && campaign.endMonth < current ? campaign.endMonth : current;
    if (campaign.startMonth > last) return { campaign: campaignView(campaign), months: [] };
    const rows = await this.monthRows(campaign, last);
    const months = rows.map((r) => ({ month: r.month, expectedKobo: n(r.expected), receivedKobo: n(r.received), targetKobo: campaign.targetMonthlyKobo === null ? null : n(campaign.targetMonthlyKobo) }));
    return {
      campaign: campaignView(campaign),
      months,
      toDate: {
        targetKobo: campaign.targetMonthlyKobo === null ? null : months.length * n(campaign.targetMonthlyKobo),
        expectedKobo: months.reduce((s, m) => s + m.expectedKobo, 0),
        receivedKobo: months.reduce((s, m) => s + m.receivedKobo, 0),
      },
    };
  }

  /**
   * The whole campaign, whatever month is picked: what leaders pledge each
   * month and a year, the campaign's total when it has an end, what has fallen
   * due so far, everything received, and what is still outstanding.
   */
  private async allTime(campaign: PledgeCampaign, now: Date) {
    const current = lagosMonth(now);
    const [live] = await this.prisma.$queryRaw<{ leaders: bigint; monthly: bigint; received: bigint }[]>`
      SELECT
        (SELECT COUNT(*) FROM "LeaderPledge" p WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaign.id} AND p.status <> 'CANCELLED')::bigint AS leaders,
        COALESCE((SELECT SUM(p."monthlyAmountKobo") FROM "LeaderPledge" p WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaign.id} AND p.status = 'ACTIVE'), 0)::bigint AS monthly,
        COALESCE((SELECT SUM(pay."amountKobo") FROM "LeaderPledgePayment" pay JOIN "LeaderPledge" p ON p.id = pay."pledgeId"
          WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaign.id}), 0)::bigint AS received`;
    const toDate = campaign.startMonth <= current ? await this.monthRows(campaign, campaign.endMonth && campaign.endMonth < current ? campaign.endMonth : current) : [];
    const whole = campaign.endMonth ? await this.monthRows(campaign, campaign.endMonth) : null;
    const dueToDate = toDate.reduce((sum, m) => sum + m.expected, 0n);
    const shortToDate = toDate.reduce((sum, m) => sum + (m.expected > m.received ? m.expected - m.received : 0n), 0n);
    const monthly = n(live?.monthly ?? 0n);
    return {
      leadersPledged: n(live?.leaders ?? 0n),
      monthlyKobo: monthly,
      yearlyKobo: monthly * 12,
      campaignTotalKobo: whole ? n(whole.reduce((sum, m) => sum + m.expected, 0n)) : null,
      dueToDateKobo: n(dueToDate),
      receivedKobo: n(live?.received ?? 0n),
      outstandingKobo: n(shortToDate),
    };
  }

  /** Each month from the campaign's start to `until`: what was pledged for it and what came in. */
  private monthRows(campaign: PledgeCampaign, until: string) {
    return this.prisma.$queryRaw<{ month: string; expected: bigint; received: bigint }[]>`
      WITH months AS (
        SELECT to_char(d, 'YYYY-MM') AS month
        FROM generate_series(to_date(${campaign.startMonth}, 'YYYY-MM'), to_date(${until}, 'YYYY-MM'), interval '1 month') d
      )
      SELECT mo.month,
        COALESCE((
          SELECT SUM(t."monthlyAmountKobo") FROM (
            SELECT DISTINCT ON (r."pledgeId") r."monthlyAmountKobo", r.status
            FROM "LeaderPledgeRevision" r JOIN "LeaderPledge" p ON p.id = r."pledgeId"
            WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaign.id} AND r."effectiveFromMonth" <= mo.month
            ORDER BY r."pledgeId", r."effectiveFromMonth" DESC, r."createdAt" DESC
          ) t WHERE t.status = 'ACTIVE'
        ), 0)::bigint AS expected,
        COALESCE((
          SELECT SUM(pay."amountKobo") FROM "LeaderPledgePayment" pay JOIN "LeaderPledge" p ON p.id = pay."pledgeId"
          WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaign.id} AND pay."periodMonth" = mo.month
        ), 0)::bigint AS received
      FROM months mo ORDER BY mo.month`;
  }

  private pledgeRows(campaignId: string, month: string) {
    return this.prisma.$queryRaw<PledgeRow[]>`
      WITH terms AS (
        SELECT DISTINCT ON (r."pledgeId") r."pledgeId", r."monthlyAmountKobo", r."dueDay", r.status
        FROM "LeaderPledgeRevision" r JOIN "LeaderPledge" p ON p.id = r."pledgeId"
        WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId} AND r."effectiveFromMonth" <= ${month}
        ORDER BY r."pledgeId", r."effectiveFromMonth" DESC, r."createdAt" DESC
      ), paid AS (
        SELECT pay."pledgeId", SUM(pay."amountKobo")::bigint AS received
        FROM "LeaderPledgePayment" pay JOIN "LeaderPledge" p ON p.id = pay."pledgeId"
        WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId} AND pay."periodMonth" = ${month}
        GROUP BY pay."pledgeId"
      ), given AS (
        SELECT pay."pledgeId", SUM(pay."amountKobo")::bigint AS total
        FROM "LeaderPledgePayment" pay JOIN "LeaderPledge" p ON p.id = pay."pledgeId"
        WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId}
        GROUP BY pay."pledgeId"
      )
      SELECT p.id, p."profileId", p.status::text AS status, p."startMonth",
        COALESCE(t."monthlyAmountKobo", p."monthlyAmountKobo") AS "monthlyAmountKobo",
        COALESCE(t."dueDay", p."dueDay") AS "dueDay",
        t.status::text AS "termStatus",
        COALESCE(paid.received, 0)::bigint AS "receivedKobo",
        COALESCE(given.total, 0)::bigint AS "totalGivenKobo",
        m."firstName", m."lastName", m.email, m.phone
      FROM "LeaderPledge" p
      LEFT JOIN terms t ON t."pledgeId" = p.id
      LEFT JOIN paid ON paid."pledgeId" = p.id
      LEFT JOIN given ON given."pledgeId" = p.id
      LEFT JOIN "Member" m ON m."profileId" = p."profileId"
      WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId}
        AND (p.status <> 'CANCELLED' OR t.status IS NOT NULL OR paid.received IS NOT NULL)
      ORDER BY COALESCE(t."monthlyAmountKobo", p."monthlyAmountKobo") DESC, m."firstName"`;
  }

  /** Expected, received and still outstanding for the month, and how many leaders owe something. */
  private async totals(campaignId: string, month: string) {
    const [row] = await this.prisma.$queryRaw<{ expected: bigint; received: bigint; outstanding: bigint; pledgers: bigint }[]>`
      WITH terms AS (
        SELECT DISTINCT ON (r."pledgeId") r."pledgeId", r."monthlyAmountKobo", r.status
        FROM "LeaderPledgeRevision" r JOIN "LeaderPledge" p ON p.id = r."pledgeId"
        WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId} AND r."effectiveFromMonth" <= ${month}
        ORDER BY r."pledgeId", r."effectiveFromMonth" DESC, r."createdAt" DESC
      ), paid AS (
        SELECT pay."pledgeId", SUM(pay."amountKobo") AS received
        FROM "LeaderPledgePayment" pay JOIN "LeaderPledge" p ON p.id = pay."pledgeId"
        WHERE p."tenantId" = ${this.tenantId} AND p."campaignId" = ${campaignId} AND pay."periodMonth" = ${month}
        GROUP BY pay."pledgeId"
      )
      SELECT
        COALESCE(SUM(t."monthlyAmountKobo") FILTER (WHERE t.status = 'ACTIVE'), 0)::bigint AS expected,
        COALESCE((SELECT SUM(received) FROM paid), 0)::bigint AS received,
        COALESCE(SUM(GREATEST(t."monthlyAmountKobo" - COALESCE(paid.received, 0), 0)) FILTER (WHERE t.status = 'ACTIVE'), 0)::bigint AS outstanding,
        COUNT(*) FILTER (WHERE t.status = 'ACTIVE')::bigint AS pledgers
      FROM terms t LEFT JOIN paid ON paid."pledgeId" = t."pledgeId"`;
    return row ?? { expected: 0n, received: 0n, outstanding: 0n, pledgers: 0n };
  }
}

function campaignView(c: PledgeCampaign) {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    targetMonthlyKobo: c.targetMonthlyKobo === null ? null : n(c.targetMonthlyKobo),
    minPledgeKobo: n(c.minPledgeKobo),
    startMonth: c.startMonth,
    endMonth: c.endMonth,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
  };
}

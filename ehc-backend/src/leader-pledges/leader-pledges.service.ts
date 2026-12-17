import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LeaderPledgeStatus, Prisma, type LeaderPledge, type LeaderPledgeRevision } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { GivingService } from '../giving/giving.service';
import { PrismaService } from '../prisma/prisma.service';
import type { ProviderId } from '../payments/providers/payment-provider';
import type { CreatePledge, UpdatePledge } from './leader-pledges.schema';
import { PledgeEligibilityService } from './pledge-eligibility.service';
import {
  addMonths,
  defaultStartMonth,
  dueDateFor,
  expectedFor,
  lagosMonth,
  lagosToday,
  monthStatus,
  nextUnpaidMonth,
  termsFor,
  toKobo,
} from './pledge-months';

export const PLEDGE_PURPOSE = 'leader-pledge';
const SNOOZE_DAYS = 3;
const k = (v: bigint) => Number(v);

/**
 * A leader's own pledge: making it, changing it (from the next unpaid month,
 * with a revision kept), pausing, cancelling, paying online, and the prompt
 * that asks them to pledge. Every call checks the leader is eligible now.
 */
@Injectable()
export class LeaderPledgesService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility: PledgeEligibilityService,
    private readonly giving: GivingService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  activeCampaign() {
    return this.prisma.pledgeCampaign.findFirst({ where: { tenantId: this.tenantId, status: 'ACTIVE' } });
  }

  private livePledge(campaignId: string, profileId: string) {
    return this.prisma.leaderPledge.findFirst({
      where: { tenantId: this.tenantId, campaignId, profileId, status: { not: 'CANCELLED' } },
      include: { Revisions: true, Payments: { orderBy: { paidAt: 'desc' } } },
    });
  }

  /** All leaders' pledges to a campaign added up, for leaders to see: totals only, never a name or a single pledge. */
  private async together(campaignId: string) {
    const [pledged, given] = await Promise.all([
      this.prisma.leaderPledge.aggregate({ where: { tenantId: this.tenantId, campaignId, status: 'ACTIVE' }, _sum: { monthlyAmountKobo: true } }),
      this.prisma.leaderPledgePayment.aggregate({ where: { tenantId: this.tenantId, Pledge: { campaignId } }, _sum: { amountKobo: true } }),
    ]);
    return { pledgedMonthlyKobo: k(pledged._sum.monthlyAmountKobo ?? 0n), givenKobo: k(given._sum.amountKobo ?? 0n) };
  }

  /** What the dashboard shows a leader. Not eligible: just that, and nothing else. */
  async me(actor: AuthUser, now = new Date()) {
    if (!(await this.eligibility.isEligible(actor))) return { eligible: false as const };
    const profileId = actor.profileId!;
    const campaign = await this.activeCampaign();
    if (!campaign) return { eligible: true as const, campaign: null, pledge: null, prompt: false, providers: this.giving.available() };
    const [pledge, snooze, together] = await Promise.all([
      this.livePledge(campaign.id, profileId),
      this.prisma.leaderPledgePromptState.findUnique({ where: { profileId_campaignId: { profileId, campaignId: campaign.id } } }),
      this.together(campaign.id),
    ]);
    return {
      eligible: true as const,
      campaign: { id: campaign.id, title: campaign.title, description: campaign.description, minPledgeKobo: k(campaign.minPledgeKobo), startMonth: campaign.startMonth, endMonth: campaign.endMonth },
      pledge: pledge ? this.view(pledge, now) : null,
      together,
      prompt: !pledge && !(snooze && snooze.snoozedUntil > now),
      providers: this.giving.available(),
      today: lagosToday(now),
    };
  }

  /** A pledge as the leader sees it: current terms, the next due date, and this month's standing. */
  view(p: LeaderPledge & { Revisions: LeaderPledgeRevision[]; Payments: { id: string; periodMonth: string; amountKobo: bigint; paidAt: Date; method: string; reference: string | null; note: string | null; recordedById: string | null; statementPath: string | null }[] }, now = new Date()) {
    const month = lagosMonth(now);
    const today = lagosToday(now);
    const terms = termsFor(p.Revisions, month);
    const expected = expectedFor(terms);
    const received = p.Payments.filter((x) => x.periodMonth === month).reduce((s, x) => s + x.amountKobo, 0n);
    const dueDay = terms?.dueDay ?? p.dueDay;
    const dueThisMonth = dueDateFor(month, dueDay);
    const nextDue = p.status !== 'ACTIVE' ? null : month < p.startMonth ? dueDateFor(p.startMonth, p.dueDay)
      : received >= expected || today > dueThisMonth ? dueDateFor(addMonths(month, 1), p.dueDay) : dueThisMonth;
    const upcoming = p.Revisions.filter((r) => r.effectiveFromMonth > month).sort((a, b) => a.effectiveFromMonth.localeCompare(b.effectiveFromMonth))[0];
    return {
      id: p.id,
      monthlyAmountKobo: k(p.monthlyAmountKobo),
      dueDay: p.dueDay,
      startMonth: p.startMonth,
      status: p.status,
      note: p.note,
      nextDueDate: nextDue,
      thisMonth: { month, expectedKobo: k(expected), receivedKobo: k(received), dueDate: dueThisMonth, status: monthStatus(expected, received, dueThisMonth, today) },
      upcomingChange: upcoming ? { fromMonth: upcoming.effectiveFromMonth, monthlyAmountKobo: k(upcoming.monthlyAmountKobo), dueDay: upcoming.dueDay, status: upcoming.status } : null,
      // Every payment, so the leader can see and download all they have given.
      payments: p.Payments.map((x) => ({
        id: x.id, periodMonth: x.periodMonth, amountKobo: k(x.amountKobo), method: x.method, paidAt: x.paidAt.toISOString(), note: x.note,
        reference: x.reference, hasStatement: !!x.statementPath,
        // Recorded by the leader themselves: they may remove it again. An admin's entry or an online payment they may not.
        recordedByYou: x.recordedById === p.profileId,
      })),
      createdAt: p.createdAt.toISOString(),
    };
  }

  /** Make a pledge. Sending the same pledge twice returns the first one, so a double tap is harmless. */
  async create(actor: AuthUser, input: CreatePledge, now = new Date()) {
    const profileId = await this.eligibility.assertEligible(actor);
    const campaign = await this.activeCampaign();
    if (!campaign || campaign.id !== input.campaignId) throw new BadRequestException('There is no open pledge campaign to pledge to');
    const amount = toKobo(input.monthlyAmount);
    if (amount < campaign.minPledgeKobo) throw new BadRequestException(`The smallest monthly pledge is ₦${(Number(campaign.minPledgeKobo) / 100).toLocaleString('en-NG')}`);
    const current = lagosMonth(now);
    const startMonth = input.startMonth ?? defaultStartMonth(input.dueDay, now);
    const earliest = campaign.startMonth > current ? campaign.startMonth : current;
    if (startMonth < earliest) throw new BadRequestException('Start from this month or later');
    if (campaign.endMonth && startMonth > campaign.endMonth) throw new BadRequestException('That is after the campaign ends');

    const existing = await this.livePledge(campaign.id, profileId);
    if (existing) {
      if (existing.monthlyAmountKobo === amount && existing.dueDay === input.dueDay) return this.view(existing, now);
      throw new ConflictException('You already have a pledge. Change it instead.');
    }
    const id = randomUUID();
    try {
      await this.prisma.$transaction([
        this.prisma.leaderPledge.create({
          data: { id, tenantId: this.tenantId, campaignId: campaign.id, profileId, monthlyAmountKobo: amount, dueDay: input.dueDay, startMonth, note: input.note },
        }),
        this.prisma.leaderPledgeRevision.create({
          data: { id: randomUUID(), tenantId: this.tenantId, pledgeId: id, monthlyAmountKobo: amount, dueDay: input.dueDay, status: 'ACTIVE', effectiveFromMonth: startMonth, changedById: profileId },
        }),
      ]);
    } catch (error) {
      // Two submits raced: the unique index let one through. Return that one.
      if ((error as Prisma.PrismaClientKnownRequestError).code !== 'P2002') throw error;
    }
    return this.view((await this.livePledge(campaign.id, profileId))!, now);
  }

  /** Change the amount or day from the next unpaid month; the note changes at once. */
  async update(actor: AuthUser, input: UpdatePledge, now = new Date()) {
    const pledge = await this.mineOrThrow(actor);
    const amount = input.monthlyAmount !== undefined ? toKobo(input.monthlyAmount) : pledge.monthlyAmountKobo;
    const dueDay = input.dueDay ?? pledge.dueDay;
    if (amount !== pledge.monthlyAmountKobo || dueDay !== pledge.dueDay) {
      const campaign = await this.prisma.pledgeCampaign.findUniqueOrThrow({ where: { id: pledge.campaignId } });
      if (amount < campaign.minPledgeKobo) throw new BadRequestException('That is below the smallest monthly pledge');
      await this.revise(pledge, { monthlyAmountKobo: amount, dueDay, status: pledge.status }, actor.profileId, now);
    }
    if (input.note !== undefined) await this.prisma.leaderPledge.update({ where: { id: pledge.id }, data: { note: input.note } });
    return this.view((await this.mineOrThrow(actor))!, now);
  }

  async setStatus(actor: AuthUser, status: LeaderPledgeStatus, now = new Date()) {
    const pledge = await this.mineOrThrow(actor);
    if (pledge.status === status) return this.view(pledge, now);
    await this.revise(pledge, { monthlyAmountKobo: pledge.monthlyAmountKobo, dueDay: pledge.dueDay, status }, actor.profileId, now);
    if (status === 'CANCELLED') return { cancelled: true };
    return this.view((await this.mineOrThrow(actor))!, now);
  }

  /** Writes a revision from the next unpaid month and updates the pledge's current terms. */
  private async revise(pledge: LeaderPledge & { Payments: { periodMonth: string }[] }, terms: { monthlyAmountKobo: bigint; dueDay: number; status: LeaderPledgeStatus }, by: string | null, now: Date) {
    const from = nextUnpaidMonth(pledge.startMonth, pledge.Payments.map((p) => p.periodMonth), now);
    await this.prisma.$transaction([
      this.prisma.leaderPledgeRevision.create({
        data: { id: randomUUID(), tenantId: this.tenantId, pledgeId: pledge.id, ...terms, effectiveFromMonth: from, changedById: by },
      }),
      this.prisma.leaderPledge.update({ where: { id: pledge.id }, data: terms }),
    ]);
  }

  /** "Remind me later": the prompt stays away for three days. */
  async snooze(actor: AuthUser, now = new Date()) {
    const profileId = await this.eligibility.assertEligible(actor);
    const campaign = await this.activeCampaign();
    if (!campaign) return { snoozedUntil: null };
    const snoozedUntil = new Date(now.getTime() + SNOOZE_DAYS * 86_400_000);
    await this.prisma.leaderPledgePromptState.upsert({
      where: { profileId_campaignId: { profileId, campaignId: campaign.id } },
      create: { profileId, campaignId: campaign.id, tenantId: this.tenantId, snoozedUntil },
      update: { snoozedUntil },
    });
    return { snoozedUntil: snoozedUntil.toISOString() };
  }

  /**
   * Give online towards a month (this month by default): the amount chosen, or
   * what is left for the month when none is given. Giving beyond the pledge is welcome.
   */
  async pay(actor: AuthUser, input: { provider?: ProviderId; month?: string; amount?: number }, now = new Date()) {
    const pledge = await this.mineOrThrow(actor);
    const month = input.month ?? lagosMonth(now);
    const expected = expectedFor(termsFor(pledge.Revisions, month));
    const received = pledge.Payments.filter((p) => p.periodMonth === month).reduce((s, p) => s + p.amountKobo, 0n);
    const balance = input.amount !== undefined ? toKobo(input.amount) : expected - received;
    if (balance <= 0n) throw new BadRequestException('Nothing is left to pay for that month. Thank you! Enter an amount to give more.');
    const member = await this.prisma.member.findFirst({ where: { profileId: pledge.profileId }, select: { firstName: true, lastName: true } });
    const campaign = await this.prisma.pledgeCampaign.findUniqueOrThrow({ where: { id: pledge.campaignId } });
    return this.giving.start({
      provider: input.provider,
      purpose: PLEDGE_PURPOSE,
      amountKobo: Number(balance),
      email: actor.email,
      name: member ? `${member.firstName} ${member.lastName ?? ''}`.trim() : null,
      category: campaign.title,
      description: `${campaign.title}: pledge for ${month}`,
      metadata: { pledgeId: pledge.id, periodMonth: month },
    });
  }

  /** The leader's live pledge on the active campaign, or 404. */
  async mineOrThrow(actor: AuthUser) {
    const profileId = await this.eligibility.assertEligible(actor);
    const campaign = await this.activeCampaign();
    const pledge = campaign ? await this.livePledge(campaign.id, profileId) : null;
    if (!pledge) throw new NotFoundException('You have not pledged yet');
    return pledge;
  }
}

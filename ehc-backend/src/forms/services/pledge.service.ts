import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type FormSubmission } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import type { Env } from '../../config/env.validation';
import type { AuthUser } from '../../auth/types/auth-user';
import { localDate } from '../../reading-plan/local-date.util';
import { FormsEmailDispatchService } from './forms-email-dispatch.service';
import type { PledgeDto, PledgeMethod } from '../dto/pledge.dto';
import type { PledgeInstallmentDto } from '../dto/pledge-installment.dto';
import { PROJECT_ACCOUNT } from '../../common/project-account';

/**
 * Projects members can pledge towards. The key is the URL segment, so a new
 * appeal is one line here rather than a new feature.
 */
export const PLEDGE_CAMPAIGNS = {
  'sound-media': {
    title: 'Building Project',
    // The church's project account. Shown on the pledge pages and repeated in
    // every pledge email, so nobody has to hunt for where to send the money.
    remittance: PROJECT_ACCOUNT,
  },
} as const;
export type PledgeCampaign = keyof typeof PLEDGE_CAMPAIGNS;

const TIMEZONE = 'Africa/Lagos';

const METHOD_LABEL: Record<PledgeMethod, string> = {
  ONE_TIME: 'One-time payment',
  WEEKLY: 'Weekly installments',
  MONTHLY: 'Monthly installments',
  OTHER: 'Other',
};

interface StoredPledge {
  profileId: string | null;
  memberId: string | null;
  fullName: string;
  phone: string;
  email: string;
  /** The whole pledge. Null for monthly giving with no end date: there is no total. */
  amount: number | null;
  method: PledgeMethod;
  methodOther: string | null;
  installmentAmount: number | null;
  /** Monthly giving: the day of the month, 1 to 31. Absent on older pledges. */
  payDay?: number | null;
  /** Null for monthly giving with no end date. */
  completeBy: string | null;
  contactMe: boolean;
  trackingTokenHash: string | null;
  installments: PledgeInstallmentRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface PledgeInstallmentRecord {
  id: string;
  amount: number;
  givenOn: string;
  note: string | null;
  createdAt: string;
}

const naira = (amount: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);

const ordinal = (day: number) => {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] ?? 'th';
  return `${day}${suffix}`;
};

/** Monthly giving with no end date: a monthly amount and a day, but no total. */
export const isOngoing = (pledge: { amount: number | null }) => pledge.amount === null;

const longDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));

/**
 * Financial pledges from members, stored as form submissions so a new appeal
 * needs no database change.
 *
 * One pledge per member per project: submitting again updates it, because a
 * pledge is a single intention that changes with circumstances, not a stream
 * of entries. The member and the church are both emailed, the same way every
 * other church form confirms itself.
 */
@Injectable()
export class PledgeService {
  private readonly tenantId: string;
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: FormsEmailDispatchService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.frontendUrl =
      config.get('FRONTEND_URL', { infer: true })?.replace(/\/$/, '') ??
      'https://everlastinghills.church';
  }

  private campaignOrThrow(campaign: string): PledgeCampaign {
    if (!Object.prototype.hasOwnProperty.call(PLEDGE_CAMPAIGNS, campaign)) {
      throw new NotFoundException('There is no pledge appeal with that name');
    }
    return campaign as PledgeCampaign;
  }

  private type(campaign: PledgeCampaign) {
    return `pledge:${campaign}`;
  }

  private profileOrThrow(actor: AuthUser): string {
    if (!actor.profileId)
      throw new ForbiddenException('No profile linked to this account');
    return actor.profileId;
  }

  private find(campaign: PledgeCampaign, profileId: string) {
    return this.prisma.formSubmission.findFirst({
      where: {
        tenantId: this.tenantId,
        type: this.type(campaign),
        data: { path: ['profileId'], equals: profileId },
      },
    });
  }

  private findByEmail(campaign: PledgeCampaign, email: string) {
    return this.prisma.formSubmission.findFirst({
      where: {
        tenantId: this.tenantId,
        type: this.type(campaign),
        data: { path: ['email'], equals: email.trim().toLowerCase() },
      },
    });
  }

  private findAnonymousByEmail(campaign: PledgeCampaign, email: string) {
    return this.prisma.formSubmission.findFirst({
      where: {
        tenantId: this.tenantId,
        type: this.type(campaign),
        AND: [
          { data: { path: ['email'], equals: email.trim().toLowerCase() } },
          { data: { path: ['profileId'], equals: Prisma.JsonNull } },
        ],
      },
    });
  }

  private async resolveMemberPledge(actor: AuthUser, campaign: PledgeCampaign) {
    const profileId = this.profileOrThrow(actor);
    const linked = await this.find(campaign, profileId);
    const anonymous = await this.findAnonymousByEmail(campaign, actor.email);

    if (linked && anonymous && linked.id !== anonymous.id) {
      return this.mergeDuplicatePledges(actor, linked, anonymous);
    }
    if (linked) return linked;
    if (!anonymous) return null;

    const previous = anonymous.data as unknown as StoredPledge;
    return this.prisma.formSubmission.update({
      where: { id: anonymous.id },
      data: {
        data: {
          ...previous,
          profileId,
          memberId: actor.memberId ?? null,
          updatedAt: new Date().toISOString(),
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  private async mergeDuplicatePledges(
    actor: AuthUser,
    linked: FormSubmission,
    anonymous: FormSubmission,
  ) {
    const memberPledge = linked.data as unknown as StoredPledge;
    const publicPledge = anonymous.data as unknown as StoredPledge;
    const memberUpdated = Date.parse(
      memberPledge.updatedAt || linked.submittedAt.toISOString(),
    );
    const publicUpdated = Date.parse(
      publicPledge.updatedAt || anonymous.submittedAt.toISOString(),
    );
    const newest = publicUpdated > memberUpdated ? publicPledge : memberPledge;
    const installments = [
      ...(Array.isArray(memberPledge.installments)
        ? memberPledge.installments
        : []),
      ...(Array.isArray(publicPledge.installments)
        ? publicPledge.installments
        : []),
    ];
    const uniqueInstallments = [
      ...new Map(installments.map((item) => [item.id, item])).values(),
    ].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    const amountGiven = uniqueInstallments.reduce(
      (sum, item) => sum + item.amount,
      0,
    );
    const createdAt = [
      memberPledge.createdAt || linked.submittedAt.toISOString(),
      publicPledge.createdAt || anonymous.submittedAt.toISOString(),
    ].sort()[0];
    const merged: StoredPledge = {
      ...newest,
      profileId: this.profileOrThrow(actor),
      memberId: actor.memberId ?? null,
      amount: newest.amount === null ? null : Math.max(newest.amount, amountGiven),
      trackingTokenHash:
        memberPledge.trackingTokenHash ??
        publicPledge.trackingTokenHash ??
        null,
      installments: uniqueInstallments,
      createdAt,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.prisma.formSubmission.update({
      where: { id: linked.id },
      data: { data: merged as unknown as Prisma.InputJsonValue },
    });
    await this.prisma.formSubmission.delete({ where: { id: anonymous.id } });
    return saved;
  }

  /** The member's own pledge, or null when they have not pledged yet. */
  async mine(actor: AuthUser, campaignKey: string) {
    const campaign = this.campaignOrThrow(campaignKey);
    const row = await this.resolveMemberPledge(actor, campaign);
    return row ? this.present(row) : null;
  }

  async submit(actor: AuthUser, campaignKey: string, input: PledgeDto) {
    const campaign = this.campaignOrThrow(campaignKey);
    const profileId = this.profileOrThrow(actor);
    const existing = await this.resolveMemberPledge(actor, campaign);
    return this.persist(
      campaign,
      input,
      profileId,
      actor.memberId ?? null,
      existing,
    );
  }

  /**
   * Public visitors do not need an account. A valid optional session still
   * links the pledge and preserves the one-pledge-per-person member behavior.
   */
  async submitPublic(
    actor: AuthUser | undefined,
    campaignKey: string,
    input: PledgeDto,
  ) {
    if (actor?.profileId) return this.submit(actor, campaignKey, input);
    const campaign = this.campaignOrThrow(campaignKey);
    if (await this.findByEmail(campaign, input.email)) {
      throw new ConflictException(
        'A pledge already exists for this email address. Sign in to update it, or use the private tracking link in your confirmation email.',
      );
    }
    const trackingToken = randomBytes(24).toString('base64url');
    return this.persist(
      campaign,
      input,
      null,
      actor?.memberId ?? null,
      null,
      trackingToken,
    );
  }

  private async persist(
    campaign: PledgeCampaign,
    input: PledgeDto,
    profileId: string | null,
    memberId: string | null,
    existing: FormSubmission | null,
    trackingToken?: string,
  ) {
    this.assertCoherent(input);
    const now = new Date().toISOString();
    const inInstallments =
      input.method === 'WEEKLY' || input.method === 'MONTHLY';
    const previous = existing?.data as Partial<StoredPledge> | undefined;
    const previouslyGiven = Array.isArray(previous?.installments)
      ? previous.installments.reduce(
          (sum, installment) => sum + installment.amount,
          0,
        )
      : 0;
    const monthly = input.method === 'MONTHLY';
    const amount = input.amount ?? null;
    if (amount !== null && previouslyGiven > amount) {
      throw new BadRequestException(
        `The pledge cannot be lower than the ${naira(previouslyGiven)} already recorded`,
      );
    }
    const stored: StoredPledge = {
      profileId,
      memberId,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      email: input.email.trim().toLowerCase(),
      amount,
      method: input.method,
      methodOther:
        input.method === 'OTHER' ? (input.methodOther ?? '').trim() : null,
      installmentAmount: inInstallments
        ? (input.installmentAmount ?? null)
        : null,
      payDay: monthly ? (input.payDay ?? null) : null,
      completeBy: input.completeBy ? input.completeBy.slice(0, 10) : null,
      contactMe: input.contactMe,
      trackingTokenHash:
        previous?.trackingTokenHash ??
        (trackingToken ? this.hashTrackingToken(trackingToken) : null),
      installments: Array.isArray(previous?.installments)
        ? previous.installments
        : [],
      // Updating a pledge keeps the day it was first made.
      createdAt:
        previous?.createdAt ?? existing?.submittedAt.toISOString() ?? now,
      updatedAt: now,
    };

    const row = existing
      ? await this.prisma.formSubmission.update({
          where: { id: existing.id },
          data: { data: stored as unknown as Prisma.InputJsonValue },
        })
      : await this.prisma.formSubmission.create({
          data: {
            id: randomUUID(),
            tenantId: this.tenantId,
            type: this.type(campaign),
            data: stored as unknown as Prisma.InputJsonValue,
          },
        });

    this.notify(campaign, stored, Boolean(existing), trackingToken);
    return {
      ...this.present(row),
      ...(trackingToken ? { trackingToken } : {}),
    };
  }

  /** A public pledger's private progress page, addressed by an unguessable token. */
  async tracked(campaignKey: string, trackingToken: string) {
    const campaign = this.campaignOrThrow(campaignKey);
    return this.present(await this.findTrackedOrThrow(campaign, trackingToken));
  }

  async addMineInstallment(
    actor: AuthUser,
    campaignKey: string,
    input: PledgeInstallmentDto,
  ) {
    const campaign = this.campaignOrThrow(campaignKey);
    const row = await this.resolveMemberPledge(actor, campaign);
    if (!row)
      throw new NotFoundException(
        'Make a pledge before recording an installment',
      );
    return this.addInstallment(campaign, row, input);
  }

  async addTrackedInstallment(
    campaignKey: string,
    trackingToken: string,
    input: PledgeInstallmentDto,
  ) {
    const campaign = this.campaignOrThrow(campaignKey);
    const row = await this.findTrackedOrThrow(campaign, trackingToken);
    return this.addInstallment(campaign, row, input);
  }

  /**
   * Emails a pledger their private tracking link again.
   *
   * People who pledge without an account only hold that link, and links get
   * lost. A fresh token replaces the old one, so a forwarded or leaked link
   * stops working. The answer never says whether the address has a pledge:
   * the same reply goes to everyone, or an unrelated person could use this to
   * learn who has given.
   */
  async resendTrackingLink(campaignKey: string, email: string) {
    const campaign = this.campaignOrThrow(campaignKey);
    const row = await this.findByEmail(campaign, email);
    const sent = { sent: true } as const;
    if (!row) return sent;

    const pledge = row.data as unknown as StoredPledge;
    const title = PLEDGE_CAMPAIGNS[campaign].title;
    if (pledge.profileId) {
      this.emails.dispatch({
        to: pledge.email,
        subject: `Tracking your ${title} pledge`,
        text: [
          `Dear ${pledge.fullName.split(/\s+/)[0]},`,
          '',
          `This pledge belongs to your church account, so it is on your dashboard rather than a private link: ${this.frontendUrl}/dashboard`,
          '',
          'Sign in with this email address to see your giving and record an installment.',
          '',
          'Everlasting Hills Church',
        ].join('\n'),
        tag: 'pledge-tracking-link',
      });
      return sent;
    }

    const trackingToken = randomBytes(24).toString('base64url');
    await this.prisma.formSubmission.update({
      where: { id: row.id },
      data: {
        data: {
          ...pledge,
          trackingTokenHash: this.hashTrackingToken(trackingToken),
          updatedAt: new Date().toISOString(),
        } as unknown as Prisma.InputJsonValue,
      },
    });
    this.emails.dispatch({
      to: pledge.email,
      subject: `Your private tracking link for the ${title}`,
      text: [
        `Dear ${pledge.fullName.split(/\s+/)[0]},`,
        '',
        `Track your giving here: ${this.frontendUrl}/pledge/track/${trackingToken}`,
        '',
        'Keep this link private; anyone who has it can see and update your pledge. Any link you were sent before this one no longer works.',
        '',
        ...this.remittanceLines(campaign),
        '',
        'Everlasting Hills Church',
      ].join('\n'),
      tag: 'pledge-tracking-link',
    });
    return sent;
  }

  /** Where to send the money, for every pledge email. */
  private remittanceLines(campaign: PledgeCampaign) {
    const { bank, accountName, accountNumber, purpose } =
      PLEDGE_CAMPAIGNS[campaign].remittance;
    return [
      'Account to remit to:',
      `  ${bank} (${purpose})`,
      `  ${accountNumber}`,
      `  ${accountName}`,
    ];
  }

  private hashTrackingToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async findTrackedOrThrow(
    campaign: PledgeCampaign,
    trackingToken: string,
  ) {
    if (!/^[A-Za-z0-9_-]{32}$/.test(trackingToken)) {
      throw new NotFoundException('This pledge tracking link is not valid');
    }
    const row = await this.prisma.formSubmission.findFirst({
      where: {
        tenantId: this.tenantId,
        type: this.type(campaign),
        data: {
          path: ['trackingTokenHash'],
          equals: this.hashTrackingToken(trackingToken),
        },
      },
    });
    if (!row)
      throw new NotFoundException('This pledge tracking link is not valid');
    return row;
  }

  private async addInstallment(
    campaign: PledgeCampaign,
    row: FormSubmission,
    input: PledgeInstallmentDto,
  ) {
    const pledge = row.data as unknown as StoredPledge;
    if (input.givenOn > localDate(TIMEZONE)) {
      throw new BadRequestException(
        'The installment date cannot be in the future',
      );
    }
    const installments = Array.isArray(pledge.installments)
      ? pledge.installments
      : [];
    const amountGiven = installments.reduce(
      (sum, installment) => sum + installment.amount,
      0,
    );
    const remaining = isOngoing(pledge) ? Infinity : Math.max(pledge.amount! - amountGiven, 0);
    if (input.amount > remaining) {
      throw new BadRequestException(
        `Only ${naira(remaining)} remains on this pledge`,
      );
    }

    const now = new Date().toISOString();
    const installment: PledgeInstallmentRecord = {
      id: randomUUID(),
      amount: input.amount,
      givenOn: input.givenOn,
      note: input.note?.trim() || null,
      createdAt: now,
    };
    const updated: StoredPledge = {
      ...pledge,
      installments: [...installments, installment],
      updatedAt: now,
    };
    const saved = await this.prisma.formSubmission.update({
      where: { id: row.id },
      data: { data: updated as unknown as Prisma.InputJsonValue },
    });
    this.notifyInstallment(campaign, updated, installment);
    return this.present(saved);
  }

  /**
   * Removes a pledge for good, along with any installments recorded on it.
   * For leaders only: a test entry, a duplicate, or someone who asked the
   * church to withdraw. The member simply sees the appeal again.
   */
  async remove(campaignKey: string, id: string) {
    const campaign = this.campaignOrThrow(campaignKey);
    const { count } = await this.prisma.formSubmission.deleteMany({
      where: { id, tenantId: this.tenantId, type: this.type(campaign) },
    });
    if (count === 0) {
      throw new NotFoundException('That pledge no longer exists. It may already have been removed.');
    }
    return { id, deleted: true };
  }

  /** Every pledge to the project, newest first, with the totals leaders ask for. */
  async list(campaignKey: string) {
    const campaign = this.campaignOrThrow(campaignKey);
    const rows = await this.prisma.formSubmission.findMany({
      where: { tenantId: this.tenantId, type: this.type(campaign) },
      orderBy: { submittedAt: 'desc' },
    });
    const pledges = rows.map((row) => this.present(row));
    const ongoing = pledges.filter(isOngoing);
    return {
      campaign: { key: campaign, title: PLEDGE_CAMPAIGNS[campaign].title },
      totals: {
        pledges: pledges.length,
        // Pledges with a total: one-off gifts, and older pledges made as a total.
        amount: pledges.reduce((sum, pledge) => sum + (pledge.amount ?? 0), 0),
        // Monthly giving with no end date, added up a month at a time.
        monthlyPledges: ongoing.length,
        monthlyAmount: ongoing.reduce((sum, pledge) => sum + (pledge.installmentAmount ?? 0), 0),
        amountGiven: pledges.reduce(
          (sum, pledge) => sum + pledge.amountGiven,
          0,
        ),
        balance: pledges.reduce((sum, pledge) => sum + (pledge.balance ?? 0), 0),
        wantContact: pledges.filter((pledge) => pledge.contactMe).length,
      },
      pledges,
    };
  }

  /** Rules that span fields, which decorators on single fields cannot say. */
  private assertCoherent(input: PledgeDto) {
    const inInstallments =
      input.method === 'WEEKLY' || input.method === 'MONTHLY';
    if (input.method === 'MONTHLY' && !input.installmentAmount) {
      throw new BadRequestException('Tell us how much you wish to pledge monthly');
    }
    if (inInstallments && !input.installmentAmount) {
      throw new BadRequestException(
        'Tell us how much you expect to give per installment',
      );
    }
    // Monthly giving may run with no end: no total and no end date. Every
    // other pledge, a one-off gift included, needs both.
    const openEnded = input.method === 'MONTHLY' && input.amount === undefined && !input.completeBy;
    if (input.method === 'MONTHLY' && openEnded && !input.payDay) {
      throw new BadRequestException('Choose the day of the month you will give');
    }
    if (!openEnded && input.amount === undefined) {
      throw new BadRequestException('Tell us how much you wish to give');
    }
    if (!openEnded && !input.completeBy) {
      throw new BadRequestException(
        input.method === 'ONE_TIME' ? 'Choose when you will give' : 'Choose your expected completion date',
      );
    }
    if (inInstallments && input.amount !== undefined && input.installmentAmount! > input.amount) {
      throw new BadRequestException(
        'An installment cannot be more than the whole pledge',
      );
    }
    if (input.method === 'OTHER' && !input.methodOther?.trim()) {
      throw new BadRequestException(
        'Tell us how you intend to redeem your pledge',
      );
    }
    if (input.completeBy && input.completeBy.slice(0, 10) < localDate(TIMEZONE)) {
      throw new BadRequestException(
        'Choose a completion date from today onwards',
      );
    }
  }

  private present(row: {
    id: string;
    data: Prisma.JsonValue;
    submittedAt: Date;
  }) {
    const {
      profileId: _profileId,
      trackingTokenHash: _trackingTokenHash,
      installments: rawInstallments,
      ...pledge
    } = row.data as unknown as StoredPledge;
    const installments = Array.isArray(rawInstallments) ? rawInstallments : [];
    const amountGiven = installments.reduce(
      (sum, installment) => sum + installment.amount,
      0,
    );
    const total = pledge.amount ?? null;
    return {
      id: row.id,
      ...pledge,
      amount: total,
      payDay: pledge.payDay ?? null,
      completeBy: pledge.completeBy ?? null,
      installments,
      amountGiven,
      // Monthly giving with no end date has no total, so no balance or progress.
      balance: total === null ? null : Math.max(total - amountGiven, 0),
      progressPercent:
        total === null ? null : total > 0 ? Math.min(100, Math.round((amountGiven / total) * 100)) : 0,
    };
  }

  private notify(
    campaign: PledgeCampaign,
    pledge: StoredPledge,
    updated: boolean,
    trackingToken?: string,
  ) {
    const title = PLEDGE_CAMPAIGNS[campaign].title;
    const plan =
      pledge.method === 'OTHER'
        ? `Other: ${pledge.methodOther}`
        : pledge.installmentAmount
          ? `${METHOD_LABEL[pledge.method]} of ${naira(pledge.installmentAmount)}`
          : METHOD_LABEL[pledge.method];
    const headline = isOngoing(pledge)
      ? `${naira(pledge.installmentAmount ?? 0)} a month`
      : naira(pledge.amount!);
    const terms = isOngoing(pledge)
      ? [
          `How: Monthly giving`,
          ...(pledge.payDay ? [`Day of the month: the ${ordinal(pledge.payDay)}`] : []),
        ]
      : [
          `How: ${plan}`,
          `${pledge.method === 'ONE_TIME' ? 'Giving on' : 'Complete by'}: ${longDate(pledge.completeBy!)}`,
        ];
    const details = [
      `Name: ${pledge.fullName}`,
      `Phone (WhatsApp): ${pledge.phone}`,
      `Email: ${pledge.email}`,
      `Pledge: ${headline}`,
      ...terms,
      `Contact about this pledge: ${pledge.contactMe ? 'Yes' : 'No'}`,
    ];

    const trackingLine = trackingToken
      ? `Track your installments: ${this.frontendUrl}/pledge/track/${trackingToken}`
      : `Track your installments from your dashboard: ${this.frontendUrl}/dashboard`;

    this.emails.dispatch({
      to: this.emails.adminEmail,
      subject: `${updated ? 'Updated pledge' : 'New pledge'}: ${pledge.fullName} · ${headline} · ${title}`,
      text: details.join('\n'),
      tag: 'pledge-admin',
    });

    this.emails.dispatch({
      to: pledge.email,
      subject: `Your pledge to the ${title} — Everlasting Hills Church`,
      text: [
        `Dear ${pledge.fullName.split(/\s+/)[0]},`,
        '',
        `Thank you for pledging towards the ${title}. Your support helps build a lasting home for worship, ministry and the generations to come.`,
        '',
        ...details.slice(3),
        '',
        ...this.remittanceLines(campaign),
        '',
        trackingLine,
        '',
        'If your circumstances change, you can update your pledge from your dashboard or let the project team know.',
        '',
        'God bless you,',
        'Everlasting Hills Church',
      ].join('\n'),
      tag: 'pledge-member',
    });
  }

  private notifyInstallment(
    campaign: PledgeCampaign,
    pledge: StoredPledge,
    installment: PledgeInstallmentRecord,
  ) {
    const amountGiven = pledge.installments.reduce(
      (sum, item) => sum + item.amount,
      0,
    );
    const balance = isOngoing(pledge) ? null : Math.max(pledge.amount! - amountGiven, 0);
    const title = PLEDGE_CAMPAIGNS[campaign].title;
    this.emails.dispatch({
      to: pledge.email,
      subject: `Installment recorded for your ${title} pledge`,
      text: [
        `Dear ${pledge.fullName.split(/\s+/)[0]},`,
        '',
        `We recorded your ${naira(installment.amount)} installment dated ${longDate(installment.givenOn)}.`,
        `Total recorded: ${naira(amountGiven)}`,
        ...(balance === null ? [] : [`Balance remaining: ${naira(balance)}`]),
        '',
        ...(balance === null || balance > 0 ? [...this.remittanceLines(campaign), ''] : []),
        'Thank you for your support.',
        'Everlasting Hills Church',
      ].join('\n'),
      tag: 'pledge-installment',
    });
  }
}

import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type FormSubmission } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { SaveMonth, SavePledge } from './leader-pledges.schema';

/** Stored as a form submission, like the Sound & Media pledges, so it needs no table of its own. */
export const BUILDING_PLEDGE_TYPE = 'leader-pledge:building';
/** How far ahead a leader may say they will give a different amount. */
export const MONTHS_AHEAD = 12;

/** "2026-12": the month in Lagos (UTC+1 all year), not UTC, which is still last month for the first hour. */
export function lagosMonth(at: Date | string = new Date()): string {
  return new Date(new Date(at).getTime() + 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** "2026-12" plus 3 → "2027-03". */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

interface MonthAmount {
  amount: number;
  note: string | null;
  updatedAt: string;
}

interface StoredPledge {
  profileId: string;
  name: string;
  email: string;
  /** The leader's highest role when they last saved. */
  role: string | null;
  /** The regular amount, every month. */
  amount: number;
  /** The day of the month they pay, 1 to 31. Null on pledges made before it was asked. */
  dayOfMonth: number | null;
  note: string | null;
  /** The first month the pledge counts for, "2026-12". */
  startMonth: string;
  /** Months with a different amount from the regular one, by "2027-02". */
  months: Record<string, MonthAmount>;
  createdAt: string;
  updatedAt: string;
}

export type LeaderPledgeView = Omit<StoredPledge, 'months'> & {
  id: string;
  months: (MonthAmount & { month: string })[];
};

/**
 * Leaders' pledges to the building project. Each leader commits a regular
 * amount every month and the day they pay it, and may say they will give a
 * different amount in a particular month (God can bless them to give ₦100,000
 * in February on a ₦50,000 pledge) without changing the regular pledge.
 * Only the Super Admin sees everyone's.
 */
@Injectable()
export class LeaderPledgesService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async mine(actor: AuthUser, now = new Date()) {
    const row = await this.find(this.profileOrThrow(actor));
    return { month: lagosMonth(now), pledge: row ? present(row) : null };
  }

  /** Make or change the regular pledge. Months with their own amount keep them. */
  async save(actor: AuthUser, input: SavePledge, now = new Date()): Promise<LeaderPledgeView> {
    const profileId = this.profileOrThrow(actor);
    const [existing, member] = await Promise.all([
      this.find(profileId),
      this.prisma.member.findFirst({ where: { profileId }, select: { firstName: true, lastName: true } }),
    ]);
    const previous = existing ? stored(existing) : null;
    const name = [member?.firstName, member?.lastName].filter(Boolean).join(' ').trim();
    const stamp = now.toISOString();
    return this.write(existing, {
      profileId,
      name: name || previous?.name || actor.email,
      email: actor.email.toLowerCase(),
      role: actor.role ?? null,
      amount: input.amount,
      dayOfMonth: input.dayOfMonth,
      note: input.note,
      startMonth: previous?.startMonth ?? lagosMonth(now),
      months: previous?.months ?? {},
      createdAt: previous?.createdAt ?? stamp,
      updatedAt: stamp,
    });
  }

  /** Give a different amount in one month, this month or up to a year ahead. */
  async setMonth(actor: AuthUser, month: string, input: SaveMonth, now = new Date()) {
    const { row, pledge } = await this.ownOrThrow(actor);
    const current = lagosMonth(now);
    if (month < current || month > addMonths(current, MONTHS_AHEAD)) {
      throw new BadRequestException(`Choose this month or one of the next ${MONTHS_AHEAD}`);
    }
    const stamp = now.toISOString();
    pledge.months = { ...pledge.months, [month]: { amount: input.amount, note: input.note, updatedAt: stamp } };
    pledge.updatedAt = stamp;
    return this.write(row, pledge);
  }

  /** Go back to the regular amount for that month. */
  async clearMonth(actor: AuthUser, month: string, now = new Date()) {
    const { row, pledge } = await this.ownOrThrow(actor);
    pledge.months = Object.fromEntries(Object.entries(pledge.months).filter(([m]) => m !== month));
    pledge.updatedAt = now.toISOString();
    return this.write(row, pledge);
  }

  /** Every leader's pledge. The page works out each month's amounts. */
  async list(now = new Date()) {
    const rows = await this.prisma.formSubmission.findMany({
      where: { tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE },
      orderBy: { submittedAt: 'desc' },
    });
    return { month: lagosMonth(now), pledges: rows.map(present).sort((a, b) => b.amount - a.amount) };
  }

  private async write(existing: FormSubmission | null, pledge: StoredPledge) {
    const data = pledge as unknown as Prisma.InputJsonValue;
    const row = existing
      ? await this.prisma.formSubmission.update({ where: { id: existing.id }, data: { data } })
      : await this.prisma.formSubmission.create({
          data: { id: randomUUID(), tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE, data },
        });
    return present(row);
  }

  private async ownOrThrow(actor: AuthUser) {
    const row = await this.find(this.profileOrThrow(actor));
    if (!row) throw new NotFoundException('Make your monthly pledge first');
    return { row, pledge: stored(row) };
  }

  private find(profileId: string) {
    return this.prisma.formSubmission.findFirst({
      where: { tenantId: this.tenantId, type: BUILDING_PLEDGE_TYPE, data: { path: ['profileId'], equals: profileId } },
    });
  }

  private profileOrThrow(actor: AuthUser): string {
    if (!actor.profileId) throw new ForbiddenException('No profile linked to this account');
    return actor.profileId;
  }
}

/** The stored pledge, filling in what pledges made before the day and months existed lack. */
function stored(row: FormSubmission): StoredPledge {
  const d = row.data as unknown as Partial<StoredPledge>;
  const createdAt = d.createdAt ?? row.submittedAt.toISOString();
  return {
    profileId: d.profileId!,
    name: d.name ?? '',
    email: d.email ?? '',
    role: d.role ?? null,
    amount: d.amount ?? 0,
    dayOfMonth: d.dayOfMonth ?? null,
    note: d.note ?? null,
    startMonth: d.startMonth ?? lagosMonth(createdAt),
    months: d.months ?? {},
    createdAt,
    updatedAt: d.updatedAt ?? createdAt,
  };
}

function present(row: FormSubmission): LeaderPledgeView {
  const p = stored(row);
  const months = Object.entries(p.months)
    .map(([month, m]) => ({ month, ...m }))
    .sort((a, b) => a.month.localeCompare(b.month));
  return { id: row.id, ...p, months };
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { Env } from '../config/env.validation';
import { MailDispatcher } from '../jobs/mail-dispatcher';
import { buildLeaderPledgeReminderEmail } from '../notifications/templates/leader-pledge-reminder.email';
import { PrismaService } from '../prisma/prisma.service';
import { addDays, addMonths, dueDateFor, expectedFor, lagosMonth, lagosToday, termsFor } from './pledge-months';

export type ReminderKind = 'BEFORE' | 'AFTER';

/**
 * Which reminder, if any, is due today for one month of a pledge. BEFORE from
 * two days ahead until the due date; AFTER from three days late, for a week, in
 * case the daily job missed a day. Nothing once the month is paid in full.
 */
export function reminderDue(today: string, dueDate: string, expected: bigint, received: bigint): ReminderKind | null {
  if (expected <= 0n || received >= expected) return null;
  if (today >= addDays(dueDate, -2) && today <= dueDate) return 'BEFORE';
  if (today >= addDays(dueDate, 3) && today <= addDays(dueDate, 10)) return 'AFTER';
  return null;
}

const longDate = (day: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));

/**
 * The daily pledge reminder job (Cloud Scheduler calls POST /jobs/leader-pledge-reminders
 * at 08:00 Lagos). Each reminder is logged before it is sent, under a unique
 * (pledge, month, kind), so running the job twice never sends twice.
 */
@Injectable()
export class PledgeRemindersService {
  private readonly logger = new Logger(PledgeRemindersService.name);
  private readonly tenantId: string;
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailDispatcher,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.frontendUrl = config.get('FRONTEND_URL', { infer: true })?.replace(/\/$/, '') ?? 'https://www.everlastinghills.church';
  }

  async run(now = new Date()): Promise<{ sent: number }> {
    const campaign = await this.prisma.pledgeCampaign.findFirst({ where: { tenantId: this.tenantId, status: 'ACTIVE' } });
    if (!campaign) return { sent: 0 };
    const today = lagosToday(now);
    const month = lagosMonth(now);
    // A due date late last month can need its AFTER reminder now; one early next month its BEFORE.
    const periods = [addMonths(month, -1), month, addMonths(month, 1)];
    const pledges = await this.prisma.leaderPledge.findMany({
      where: { tenantId: this.tenantId, campaignId: campaign.id, status: 'ACTIVE' },
      include: { Revisions: true, Payments: { where: { periodMonth: { in: periods } } } },
    });
    const members = await this.prisma.member.findMany({
      where: { profileId: { in: pledges.map((p) => p.profileId) } },
      select: { profileId: true, firstName: true, email: true },
    });
    const byProfile = new Map(members.map((m) => [m.profileId, m]));

    let sent = 0;
    for (const pledge of pledges) {
      const member = byProfile.get(pledge.profileId);
      if (!member?.email) continue;
      for (const period of periods) {
        if (period < pledge.startMonth) continue;
        const terms = termsFor(pledge.Revisions, period);
        if (!terms) continue;
        const expected = expectedFor(terms);
        const received = pledge.Payments.filter((p) => p.periodMonth === period).reduce((s, p) => s + p.amountKobo, 0n);
        const dueDate = dueDateFor(period, terms.dueDay);
        const kind = reminderDue(today, dueDate, expected, received);
        if (!kind) continue;
        if (!(await this.claim(pledge.id, period, kind))) continue;
        await this.mail.dispatch(
          buildLeaderPledgeReminderEmail({
            to: member.email,
            firstName: member.firstName,
            campaign: campaign.title,
            amount: Number(expected - received) / 100,
            dueDate: longDate(dueDate),
            kind,
            link: `${this.frontendUrl}/dashboard/my-pledge`,
          }),
        );
        sent += 1;
      }
    }
    this.logger.log(`Pledge reminders: ${sent} sent`);
    return { sent };
  }

  /** Records the reminder; false when it was already sent. */
  private async claim(pledgeId: string, periodMonth: string, kind: ReminderKind): Promise<boolean> {
    try {
      await this.prisma.leaderPledgeReminder.create({ data: { id: randomUUID(), tenantId: this.tenantId, pledgeId, periodMonth, kind } });
      return true;
    } catch (error) {
      if ((error as Prisma.PrismaClientKnownRequestError).code === 'P2002') return false;
      throw error;
    }
  }
}

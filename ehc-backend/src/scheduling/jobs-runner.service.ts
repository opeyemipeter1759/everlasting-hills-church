import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SchedulingService } from './scheduling.service';
import { PushTriggersService } from '../push/services/push-triggers.service';
import { GoogleCalendarSyncService } from '../calendar/services/google-calendar-sync.service';
import { SermonDigestService } from '../sermon-digest/sermon-digest.service';
import { DailyFastEmailService } from '../fasting-email/daily-fast-email.service';
import { FastingPushService } from '../fasting-email/fasting-push.service';
import { FastingRecapsService } from '../fasting-email/fasting-recaps.service';
import { ClassesAdminService } from '../classes/classes-admin.service';
import { OneOnOneSweepService } from '../one-on-one/one-on-one-sweep.service';
import { PrayerWatchService } from '../prayer-watch/prayer-watch.service';
import { PrayerWatchReportsService } from '../prayer-watch/prayer-watch-reports.service';
import { ServiceCalendarService } from '../service-readiness/service-calendar.service';
import { ServiceReadinessRemindersService } from '../service-readiness/service-readiness-reminders.service';
import { OutboxService } from '../outbox/outbox.service';
import { SessionsService as PremaritalSessionsService } from '../premarital/sessions.service';
import { PledgeRemindersService } from '../leader-pledges/pledge-reminders.service';

/** Names match the @Cron({ name }) options so logs and Cloud Scheduler agree. */
export const JOB_NAMES = [
  'birthday-greetings',
  'anniversary-greetings',
  'follow-up-auto-surface',
  'follow-up-reminders',
  'attendance-absentee-emails',
  'weekly-digest',
  'google-calendar-sync',
  'push-service-reminder',
  'push-serving-reminder',
  'push-prayer-meeting',
  'push-prayer-watch-reminder',
  'sermon-digest',
  'fasting-recaps',
  'daily-fast-email',
  'fasting-push',
  'class-stalled-learners',
  'one-on-one-sweep',
  'prayer-watch-leader-terms',
  'prayer-watch-report-reminders',
  'service-calendar',
  'service-readiness-reminders',
  'outbox-sweep',
  'premarital-session-reminders',
  'leader-pledge-reminders',
] as const;
export type JobName = (typeof JOB_NAMES)[number];

export interface JobRunResult {
  job: JobName;
  ok: boolean;
  durationMs: number;
  error?: string;
}

/**
 * Runs one scheduled job on demand, by name, and awaits it. This is what
 * Cloud Scheduler hits (via JobsController); the same methods are what the
 * in-process @Cron timers call when CRON_ENABLED=true, so there is exactly one
 * implementation of each job. Errors are awaited and reported rather than
 * swallowed — cron's fireOnTick() drops them unless waitForCompletion is set,
 * and a scheduler needs a real status code to retry on.
 */
@Injectable()
export class JobsRunnerService {
  private readonly logger = new Logger(JobsRunnerService.name);

  constructor(
    private readonly scheduling: SchedulingService,
    private readonly pushTriggers: PushTriggersService,
    private readonly calendarSync: GoogleCalendarSyncService,
    private readonly sermonDigest: SermonDigestService,
    private readonly fastingRecaps: FastingRecapsService,
    private readonly dailyFastEmail: DailyFastEmailService,
    private readonly fastingPush: FastingPushService,
    private readonly classes: ClassesAdminService,
    private readonly oneOnOneSweep: OneOnOneSweepService,
    private readonly prayerWatch: PrayerWatchService,
    private readonly prayerWatchReports: PrayerWatchReportsService,
    private readonly serviceCalendar: ServiceCalendarService,
    private readonly readinessReminders: ServiceReadinessRemindersService,
    private readonly outbox: OutboxService,
    private readonly premaritalSessions: PremaritalSessionsService,
    private readonly pledgeReminders: PledgeRemindersService,
  ) {}

  isJob(name: string): name is JobName {
    return (JOB_NAMES as readonly string[]).includes(name);
  }

  async run(name: string): Promise<JobRunResult> {
    if (!this.isJob(name)) {
      throw new NotFoundException(`Unknown job "${name}". Known jobs: ${JOB_NAMES.join(', ')}`);
    }
    const started = Date.now();
    this.logger.log(`job ${name}: started (external trigger)`);
    try {
      await this.dispatch(name);
      const durationMs = Date.now() - started;
      this.logger.log(`job ${name}: finished in ${durationMs}ms`);
      return { job: name, ok: true, durationMs };
    } catch (err) {
      const durationMs = Date.now() - started;
      const error = err instanceof Error ? err.message : String(err);
      this.logger.error(`job ${name}: FAILED after ${durationMs}ms — ${error}`);
      return { job: name, ok: false, durationMs, error };
    }
  }

  private dispatch(name: JobName): Promise<void> {
    switch (name) {
      case 'birthday-greetings':
        return this.scheduling.sendBirthdayGreetings();
      case 'anniversary-greetings':
        return this.scheduling.sendAnniversaryGreetings();
      case 'follow-up-auto-surface':
        return this.scheduling.autoSurfaceFollowUps();
      case 'attendance-absentee-emails':
        return this.scheduling.sendAbsenteeEmails();
      case 'follow-up-reminders':
        return this.scheduling.sweepFollowUpReminders();
      case 'weekly-digest':
        return this.scheduling.sendWeeklyDigest();
      case 'google-calendar-sync':
        return this.calendarSync.scheduledSync();
      case 'push-service-reminder':
        return this.pushTriggers.serviceReminders();
      case 'push-serving-reminder':
        return this.pushTriggers.servingReminders();
      case 'push-prayer-meeting':
        return this.pushTriggers.prayerMeetingReminders();
      case 'push-prayer-watch-reminder':
        return this.pushTriggers.prayerWatchReminders();
      case 'sermon-digest':
        return this.sermonDigest.run().then(() => undefined);
      case 'fasting-recaps':
        return this.fastingRecaps.run().then(() => undefined);
      case 'daily-fast-email':
        return this.dailyFastEmail.run().then(() => undefined);
      case 'fasting-push':
        return this.fastingPush.run().then(() => undefined);
      case 'class-stalled-learners':
        return this.classes.notifyStalled().then(() => undefined);
      case 'one-on-one-sweep':
        return this.oneOnOneSweep.run().then(() => undefined);
      case 'prayer-watch-leader-terms':
        return this.prayerWatch.notifyEndedLeaderTerms().then(() => undefined);
      case 'prayer-watch-report-reminders':
        return this.prayerWatchReports.sendReminders().then(() => undefined);
      case 'service-calendar':
        return this.serviceCalendar.ensureUpcoming().then(() => undefined);
      case 'service-readiness-reminders':
        return this.readinessReminders.run().then(() => undefined);
      case 'outbox-sweep':
        return this.outbox.sweep().then(() => undefined);
      case 'premarital-session-reminders':
        return this.premaritalSessions.sendReminders().then(() => undefined);
      case 'leader-pledge-reminders':
        return this.pledgeReminders.run().then(() => undefined);
    }
  }
}

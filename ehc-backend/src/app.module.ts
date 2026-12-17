// Load .env before any decorator below evaluates (JobsModule.forRoot reads
// process.env.REDIS_URL synchronously). Must be the first import.
import './config/load-env';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SentryModule } from '@sentry/nestjs/setup';
import { ThrottlerModule, ThrottlerModuleOptions } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AccountAwareThrottlerGuard } from './auth/guards/account-aware-throttler.guard';
import { FormsModule } from './forms/forms.module';
import { AttendanceModule } from './attendance/attendance.module';
import { HeadcountModule } from './headcount/headcount.module';
import { DepartmentsModule } from './departments/departments.module';
import { SermonsModule } from './sermons/sermons.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { MembersModule } from './members/members.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { FollowUpModule } from './follow-up/follow-up.module';
import { FollowUpWorkflowModule } from './follow-up/follow-up-workflow.module';
import { MessageTemplatesModule } from './message-templates/message-templates.module';
import { PipelineModule } from './pipeline/pipeline.module';
import { OutboxModule } from './outbox/outbox.module';
import { EvangelismModule } from './evangelism/evangelism.module';
import { CmsModule } from './cms/cms.module';
import { VisitorsModule } from './visitors/visitors.module';
import { UnitsModule } from './units/units.module';
import { NavPermissionsModule } from './nav-permissions/nav-permissions.module';
import { NotificationsModule } from './notifications/notifications.module';
import { TestimonialsModule } from './testimonials/testimonials.module';
import { UsersModule } from './users/users.module';
import { SiteSettingsModule } from './site-settings/site-settings.module';
import { UploadsModule } from './uploads/uploads.module';
import { EventsModule } from './events/events.module';
import { OverviewModule } from './overview/overview.module';
import { MemberHomeModule } from './member-home/member-home.module';
import { ServiceReadinessModule } from './service-readiness/service-readiness.module';
import { GiftExchangeModule } from './gift-exchange/gift-exchange.module';
import { WrappedModule } from './wrapped/wrapped.module';
import { SessionsModule } from './sessions/sessions.module';
import { AdminModule } from './admin/admin.module';
import { ReportsModule } from './reports/reports.module';
import { InventoryModule } from './inventory/inventory.module';
import { GivingModule } from './giving/giving.module';
import { InboxModule } from './inbox/inbox.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { BooksModule } from './books/books.module';
import { FinanceModule } from './finance/finance.module';
import { PrayerWatchModule } from './prayer-watch/prayer-watch.module';
import { OneOnOneModule } from './one-on-one/one-on-one.module';
import { BookCollectionsModule } from './book-collections/book-collections.module';
import { EmailsModule } from './emails/emails.module';
import { CommunityModule } from './community/community.module';
import { HomeCellModule } from './home-cell/home-cell.module';
import { JobsModule } from './jobs/jobs.module';
import { SchedulingModule } from './scheduling/scheduling.module';
import { ClassesModule } from './classes/classes.module';
import { StatusReportsModule } from './status-reports/status-reports.module';
import { AuditTrailModule } from './audit-trail/audit-trail.module';
import { CareCheckInsModule } from './care-check-ins/care-check-ins.module';
import { CheckUpsModule } from './check-ups/check-ups.module';
import { LeaderPledgesModule } from './leader-pledges/leader-pledges.module';
import { PremaritalModule } from './premarital/premarital.module';
import { OnlineAttendanceModule } from './online-attendance/online-attendance.module';
import { AiModule } from './ai/ai.module';
import { validateEnv } from './config/env.validation';
import type { Env } from './config/env.validation';
import { CalendarModule } from './calendar/calendar.module';
import { PushModule } from './push/push.module';
import { ReadingPlanModule } from './reading-plan/reading-plan.module';
import { ArticlesModule } from './articles/articles.module';
import { ServiceTeamsModule } from './service-teams/service-teams.module';
import { GatheringsModule } from './gatherings/gatherings.module';
import { ProgramsModule } from './programs/programs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: (raw) => validateEnv(raw) }),

    // Sentry request integration. Only registered when a DSN is configured;
    // Sentry.init() itself runs earlier in observability/instrument.ts.
    ...(process.env.SENTRY_DSN ? [SentryModule.forRoot()] : []),

    /**
     * Structured JSON logging via pino. In dev we pipe through pino-pretty for human-readable
     * output; in prod we emit raw JSON for log aggregators (Datadog, CloudWatch, etc.) to parse.
     *
     * autoLogging adds an HTTP-request log line per request with method, url, status, latency —
     * eliminates the need for a separate request-logging middleware.
     */
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProd = config.get('NODE_ENV') === 'production';
        return {
          pinoHttp: {
            level: isProd ? 'info' : 'debug',
            transport: isProd
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'HH:MM:ss.l',
                    ignore: 'pid,hostname,req,res,responseTime',
                    messageFormat: '{context} {msg}',
                  },
                },
            // Don't log the full request body — leaks secrets. Just the essentials.
            serializers: {
              req: (req) => ({ method: req.method, url: req.url }),
              res: (res) => ({ statusCode: res.statusCode }),
            },
            customLogLevel: (_req, res, err) => {
              if (err || res.statusCode >= 500) return 'error';
              if (res.statusCode >= 400) return 'warn';
              return 'info';
            },
            // Strip noisy health/asset paths if you add them later.
            autoLogging: true,
          },
        };
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService): ThrottlerModuleOptions => ({
        throttlers: [
          {
            ttl: Number(config.get('THROTTLE_TTL_MS')) || 60,
            limit: Number(config.get('THROTTLE_LIMIT')) || 100,
          },
        ],
      }),
    }),

    PrismaModule,
    AuthModule,
    FormsModule,
    AttendanceModule,
    HeadcountModule,
    DepartmentsModule,
    SermonsModule,
    AnalyticsModule,
    MembersModule,
    AssignmentsModule,
    PipelineModule,
    OutboxModule,
    FollowUpModule,
    FollowUpWorkflowModule,
    MessageTemplatesModule,
    EvangelismModule,
    CmsModule,
    VisitorsModule,
    UnitsModule,
    NavPermissionsModule,
    NotificationsModule,
    TestimonialsModule,
    UsersModule,
    SiteSettingsModule,
    UploadsModule,
    EventsModule,
    InventoryModule,
    OverviewModule,
    MemberHomeModule,
    ServiceReadinessModule,
    GiftExchangeModule,
    WrappedModule,
    SessionsModule,
    AdminModule,
    ReportsModule,
    GivingModule,
    InboxModule,
    AnnouncementsModule,
    BookCollectionsModule,
    BooksModule,
    FinanceModule,
    PrayerWatchModule,
    OneOnOneModule,
    EmailsModule,
    CommunityModule,
    HomeCellModule,
    JobsModule.forRoot(),
    SchedulingModule,
    CalendarModule,
    PushModule,
    ReadingPlanModule,
    ArticlesModule,
    ServiceTeamsModule,
    GatheringsModule,
    ProgramsModule,
    ClassesModule,
    StatusReportsModule,
    AuditTrailModule,
    CareCheckInsModule,
    CheckUpsModule,
    LeaderPledgesModule,
    PremaritalModule,
    OnlineAttendanceModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: AccountAwareThrottlerGuard },
  ],
})
export class AppModule {}

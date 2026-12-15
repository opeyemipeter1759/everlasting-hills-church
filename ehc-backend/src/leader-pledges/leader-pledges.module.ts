import { Module, type OnModuleInit } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GivingModule } from '../giving/giving.module';
import { GivingService } from '../giving/giving.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LeaderPledgesController } from './leader-pledges.controller';
import { LeaderPledgesService, PLEDGE_PURPOSE } from './leader-pledges.service';
import { PledgeAdminController } from './pledge-admin.controller';
import { PledgeAdminService } from './pledge-admin.service';
import { PledgeEligibilityService } from './pledge-eligibility.service';
import { PledgePaymentsService } from './pledge-payments.service';
import { PledgeRemindersService } from './pledge-reminders.service';
import { PledgeStatementStorage } from './pledge-statement.storage';

/**
 * Leaders' monthly pledges towards a church target: the leader's own pledge,
 * the Pastor's and Admin's overview, payments (online and recorded) and the
 * daily reminders.
 */
@Module({
  imports: [PrismaModule, AuthModule, GivingModule],
  controllers: [LeaderPledgesController, PledgeAdminController],
  providers: [LeaderPledgesService, PledgeAdminService, PledgeEligibilityService, PledgePaymentsService, PledgeRemindersService, PledgeStatementStorage],
  exports: [PledgeRemindersService],
})
export class LeaderPledgesModule implements OnModuleInit {
  constructor(
    private readonly giving: GivingService,
    private readonly payments: PledgePaymentsService,
  ) {}

  /** A confirmed online payment for a pledge is credited to it. */
  onModuleInit() {
    this.giving.onConfirmed(PLEDGE_PURPOSE, (record) => this.payments.fromGateway(record));
  }
}

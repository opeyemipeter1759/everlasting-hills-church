import { Module } from '@nestjs/common';
import { GivingController } from './giving.controller';
import { GivingService } from './giving.service';

/**
 * Online giving through Paystack, Flutterwave or OPay, and the payment service
 * other features (leaders' pledges) start their payments with. PrismaService
 * and MailDispatcher come from their global modules.
 */
@Module({
  controllers: [GivingController],
  providers: [GivingService],
  exports: [GivingService],
})
export class GivingModule {}

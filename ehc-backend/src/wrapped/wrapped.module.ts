import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { WrappedController } from './wrapped.controller';
import { WrappedService } from './wrapped.service';
import { WrappedTotalsService } from './wrapped-totals.service';

/** Year Wrapped: a member's year in Gathering and The Word, and the church's award winners, calculated live. */
@Module({
  imports: [PrismaModule],
  controllers: [WrappedController],
  providers: [WrappedService, WrappedTotalsService],
})
export class WrappedModule {}

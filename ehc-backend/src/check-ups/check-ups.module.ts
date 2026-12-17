import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CareCheckInsModule } from '../care-check-ins/care-check-ins.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CheckUpsPoolService } from './check-ups-pool.service';
import { CheckUpsController } from './check-ups.controller';
import { CheckUpsService } from './check-ups.service';

/** Leaders assigned to check up on members, workers and first-timers. MailDispatcher comes from the global jobs module. */
@Module({
  imports: [PrismaModule, AuthModule, CareCheckInsModule],
  controllers: [CheckUpsController],
  providers: [CheckUpsService, CheckUpsPoolService],
})
export class CheckUpsModule {}

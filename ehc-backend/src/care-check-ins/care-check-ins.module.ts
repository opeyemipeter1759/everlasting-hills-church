import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CareCheckInsPeopleService } from './care-check-ins-people.service';
import { CareCheckInsController } from './care-check-ins.controller';
import { CareCheckInsService } from './care-check-ins.service';

/** Leaders' check-ins with members and visitors, and the Audit Log's view of them. */
@Module({
  imports: [PrismaModule],
  controllers: [CareCheckInsController],
  providers: [CareCheckInsService, CareCheckInsPeopleService],
  exports: [CareCheckInsPeopleService, CareCheckInsService],
})
export class CareCheckInsModule {}

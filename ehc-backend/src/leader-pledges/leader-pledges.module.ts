import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LeaderPledgesController } from './leader-pledges.controller';
import { LeaderPledgesService } from './leader-pledges.service';

/** Leaders' pledges to the building project, and the Super Admin's list of them. */
@Module({
  imports: [PrismaModule],
  controllers: [LeaderPledgesController],
  providers: [LeaderPledgesService],
})
export class LeaderPledgesModule {}

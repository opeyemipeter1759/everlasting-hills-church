import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GiftExchangeController } from './gift-exchange.controller';
import { GiftExchangeAdminController } from './gift-exchange-admin.controller';
import { GiftExchangeService } from './gift-exchange.service';
import { GiftExchangeAdminService } from './gift-exchange-admin.service';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';

/** Gift exchange: members show interest with one tap; admins review the list. When the countdown ends, members are paired automatically; admins review and approve. */
@Module({
  imports: [PrismaModule],
  controllers: [GiftExchangeController, GiftExchangeAdminController],
  providers: [GiftExchangeService, GiftExchangeAdminService, GiftExchangeDrawService],
})
export class GiftExchangeModule {}

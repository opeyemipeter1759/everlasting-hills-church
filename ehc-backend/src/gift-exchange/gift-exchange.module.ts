import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GiftExchangeController } from './gift-exchange.controller';
import { GiftExchangeAdminController } from './gift-exchange-admin.controller';
import { GiftExchangeService } from './gift-exchange.service';
import { GiftExchangeAdminService } from './gift-exchange-admin.service';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';
import { GiftExchangeChangesService } from './gift-exchange-changes.service';
import { GiftExchangeEmailsService } from './gift-exchange-emails.service';

/** Gift exchange: admins control the countdown, shuffle and edit pairs, then approve them for members. */
@Module({
  imports: [PrismaModule],
  controllers: [GiftExchangeController, GiftExchangeAdminController],
  providers: [GiftExchangeService, GiftExchangeAdminService, GiftExchangeDrawService, GiftExchangeEmailsService, GiftExchangeChangesService],
})
export class GiftExchangeModule {}

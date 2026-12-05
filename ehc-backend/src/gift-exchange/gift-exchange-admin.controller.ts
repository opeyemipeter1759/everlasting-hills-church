import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { GiftExchangeAdminService } from './gift-exchange-admin.service';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';
import { ListGiftEntriesQueryDto, RedoGiftDrawDto, RejectGiftEntryDto, SetGiftReceiverDto } from './dto/gift-exchange-admin.dto';

/** Admins (Admin, Admin Head, Pastor, Super Admin): who showed interest, and rejecting or reinstating an entry. */
@ApiTags('gift-exchange')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/gift-exchange')
export class GiftExchangeAdminController {
  constructor(
    private readonly admin: GiftExchangeAdminService,
    private readonly draws: GiftExchangeDrawService,
  ) {}

  @Get('draw')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'The gift exchange pairs (made automatically when the countdown ends), or when pairing opens' })
  draw() {
    return this.draws.adminView();
  }

  @Post('draw/redo')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reshuffle one group, or both, from who is signed up now (draft only)' })
  redo(@Body() body: RedoGiftDrawDto) {
    return this.draws.redo(body.group);
  }

  @Patch('draw/pairs/:giverId')
  @ApiOperation({ summary: 'Change who a member buys for; whoever was buying for that person takes their old receiver (draft only)' })
  setReceiver(@Param('giverId') giverId: string, @Body() body: SetGiftReceiverDto) {
    return this.draws.setReceiver(giverId, body.receiverId);
  }

  @Post('draw/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve the pairs: members can then see who they buy for' })
  approve(@CurrentUser() actor: AuthUser) {
    return this.draws.approve(actor);
  }

  @Post('draw/reopen')
  @HttpCode(200)
  @ApiOperation({ summary: 'Take back approval so pairs can be changed; members stop seeing their match until approved again' })
  reopen() {
    return this.draws.reopen();
  }

  @Get('entries')
  @ApiOperation({ summary: 'Everyone who signed up, newest first, with counts per status and per activity; optional status and activity filters' })
  list(@Query() query: ListGiftEntriesQueryDto) {
    return this.admin.list(query.status, query.activity);
  }

  @Patch('entries/:id/reject')
  @ApiOperation({ summary: "Reject a member's interest, with an optional reason" })
  reject(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() body: RejectGiftEntryDto) {
    return this.admin.reject(actor, id, body.reason);
  }

  @Patch('entries/:id/reinstate')
  @ApiOperation({ summary: 'Put a rejected entry back to interested and clear the reason' })
  reinstate(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.admin.reinstate(actor, id);
  }
}

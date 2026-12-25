import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { GiftExchangeAdminService } from './gift-exchange-admin.service';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';
import { GiftExchangeChangesService } from './gift-exchange-changes.service';
import { GiftExchangeEmailsService } from './gift-exchange-emails.service';
import {
  EmailGiftPartnersDto, GiftCandidatesQueryDto, ListGiftEntriesQueryDto, MoveGiftPairGroupDto, RedoGiftDrawDto, RejectGiftEntryDto,
  ReplaceInGiftPairsDto, SetGiftDrawTargetDto, SetGiftReceiverDto,
} from './dto/gift-exchange-admin.dto';

/** Admins (Admin, Admin Head, Pastor, Super Admin): who showed interest, and rejecting or reinstating an entry. */
@ApiTags('gift-exchange')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/gift-exchange')
export class GiftExchangeAdminController {
  constructor(
    private readonly admin: GiftExchangeAdminService,
    private readonly draws: GiftExchangeDrawService,
    private readonly emails: GiftExchangeEmailsService,
    private readonly changes: GiftExchangeChangesService,
  ) {}

  @Get('draw')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'The current gift exchange pairs, or the countdown target if pairing has not started' })
  draw() {
    return this.draws.adminView();
  }

  @Post('draw/start')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start a three-hour gift exchange countdown' })
  startCountdown(@CurrentUser() actor: AuthUser) {
    return this.draws.startCountdown(actor);
  }

  @Patch('draw/target')
  @ApiOperation({ summary: 'Adjust the gift exchange countdown deadline' })
  setTarget(@CurrentUser() actor: AuthUser, @Body() body: SetGiftDrawTargetDto) {
    return this.draws.setTarget(actor, new Date(body.targetDate));
  }

  @Post('draw/shuffle')
  @HttpCode(200)
  @ApiOperation({ summary: 'Stop the countdown and shuffle the current sign-ups into pairs now' })
  shuffleNow(@CurrentUser() actor: AuthUser) {
    return this.draws.shuffleNow(actor);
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

  @Post('draw/pairs/:memberId/remove')
  @HttpCode(200)
  @ApiOperation({ summary: 'Take a member out of the approved pairs; whoever was buying for them gets their receiver and is emailed the change' })
  removeFromPairs(@CurrentUser() actor: AuthUser, @Param('memberId') memberId: string) {
    return this.changes.remove(actor, memberId);
  }

  @Post('draw/pairs/:memberId/replace')
  @HttpCode(200)
  @ApiOperation({ summary: "Put another active member in someone's place in the approved pairs; both givers affected are emailed" })
  replaceInPairs(@CurrentUser() actor: AuthUser, @Param('memberId') memberId: string, @Body() body: ReplaceInGiftPairsDto) {
    return this.changes.replace(actor, memberId, body.replacementId);
  }

  @Post('draw/pairs/:memberId/move')
  @HttpCode(200)
  @ApiOperation({ summary: 'Move a member between gift exchange only and gift exchange + picnic in the approved pairs; givers affected are emailed' })
  moveGroup(@CurrentUser() actor: AuthUser, @Param('memberId') memberId: string, @Body() body: MoveGiftPairGroupDto) {
    return this.changes.move(actor, memberId, body.group);
  }

  @Get('draw/candidates')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Search active members who are not in the pairs, to replace someone' })
  candidates(@Query() query: GiftCandidatesQueryDto) {
    return this.changes.candidates(query.q ?? '');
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

  @Get('draw/emails')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'When members were emailed their partner for the current approval, if they were' })
  emailStatus() {
    return this.emails.status();
  }

  @Post('draw/emails')
  @HttpCode(200)
  @ApiOperation({ summary: 'Email every member in the approved draw who they buy for; once per approval' })
  emailPartners(@CurrentUser() actor: AuthUser, @Body() body: EmailGiftPartnersDto) {
    return this.emails.send(actor, body.date);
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

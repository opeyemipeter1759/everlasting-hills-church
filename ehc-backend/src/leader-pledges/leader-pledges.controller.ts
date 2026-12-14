import { Body, Controller, Delete, Get, Header, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { parseSchema } from '../common/zod-parse.util';
import { createPledgeSchema, ownPaymentSchema, payPledgeSchema, updatePledgeSchema } from './leader-pledges.schema';
import { LeaderPledgesService } from './leader-pledges.service';
import { PledgePaymentsService } from './pledge-payments.service';

/**
 * A leader's own monthly pledge. Signing in is enough to ask; whether they are
 * a leader is decided per request from the church's eligible roles, so a member
 * or visitor gets { eligible: false } here and 403 on everything else.
 */
@ApiTags('leader-pledges')
@Controller('leader-pledges/me')
@Roles(Role.MEMBER)
@ApiBearerAuth('access-token')
export class LeaderPledgesController {
  constructor(
    private readonly pledges: LeaderPledgesService,
    private readonly payments: PledgePaymentsService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Your pledge, this month’s standing and whether to prompt you (leaders)' })
  me(@CurrentUser() actor: AuthUser) {
    return this.pledges.me(actor);
  }

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Make your monthly pledge; sending it twice is harmless (leaders)' })
  create(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.pledges.create(actor, parseSchema(createPledgeSchema, body));
  }

  @Patch()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Change the amount or day, from your next unpaid month (leaders)' })
  update(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.pledges.update(actor, parseSchema(updatePledgeSchema, body));
  }

  @Post('pause')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pause your pledge from your next unpaid month (leaders)' })
  pause(@CurrentUser() actor: AuthUser) {
    return this.pledges.setStatus(actor, 'PAUSED');
  }

  @Post('resume')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resume a paused pledge (leaders)' })
  resume(@CurrentUser() actor: AuthUser) {
    return this.pledges.setStatus(actor, 'ACTIVE');
  }

  @Post('cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel your pledge from your next unpaid month (leaders)' })
  cancel(@CurrentUser() actor: AuthUser) {
    return this.pledges.setStatus(actor, 'CANCELLED');
  }

  @Post('snooze')
  @HttpCode(200)
  @ApiOperation({ summary: '"Remind me later": hide the pledge prompt for three days (leaders)' })
  snooze(@CurrentUser() actor: AuthUser) {
    return this.pledges.snooze(actor);
  }

  @Post('pay')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Pay what is left for a month online; returns the checkout URL (leaders)' })
  pay(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.pledges.pay(actor, parseSchema(payPledgeSchema, body ?? {}));
  }

  @Post('payments')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record a transfer or cash gift you made towards your pledge (leaders)' })
  async recordOwn(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    const input = parseSchema(ownPaymentSchema, body);
    const pledge = await this.pledges.mineOrThrow(actor);
    return this.payments.recordOwn(pledge.id, input, actor);
  }

  @Delete('payments/:id')
  @ApiOperation({ summary: 'Remove a payment you recorded yourself by mistake (leaders)' })
  async removeOwn(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    const pledge = await this.pledges.mineOrThrow(actor);
    return this.payments.removeOwn(pledge.id, id, actor);
  }
}

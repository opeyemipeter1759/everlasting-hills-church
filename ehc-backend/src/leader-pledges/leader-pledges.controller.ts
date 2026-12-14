import { Body, Controller, Delete, Get, Header, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { CHECK_IN_ROLES } from '../care-check-ins/care-check-ins.util';
import { parseSchema } from '../common/zod-parse.util';
import { LeaderPledgesService } from './leader-pledges.service';
import { monthParamSchema, saveMonthSchema, savePledgeSchema } from './leader-pledges.schema';

/**
 * The building project pledge: leaders (every role above member, as for
 * check-ins) commit a regular amount every month and the day they pay it, and
 * may give a different amount in a particular month. Only the Super Admin
 * sees everyone's.
 */
@ApiTags('leader-pledges')
@Controller('leader-pledges/building')
@Roles(...CHECK_IN_ROLES)
@ApiBearerAuth('access-token')
export class LeaderPledgesController {
  constructor(private readonly pledges: LeaderPledgesService) {}

  @Get('mine')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Your building project pledge, or null, and the current month (leaders)' })
  mine(@CurrentUser() actor: AuthUser) {
    return this.pledges.mine(actor);
  }

  @Put('mine')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Make or change your regular monthly pledge and the day you pay (leaders)' })
  save(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.pledges.save(actor, parseSchema(savePledgeSchema, body));
  }

  @Put('mine/months/:month')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Give a different amount in one month, this month or up to a year ahead (leaders)' })
  setMonth(@CurrentUser() actor: AuthUser, @Param() raw: Record<string, string>, @Body() body: unknown) {
    const { month } = parseSchema(monthParamSchema, raw);
    return this.pledges.setMonth(actor, month, parseSchema(saveMonthSchema, body));
  }

  @Delete('mine/months/:month')
  @ApiOperation({ summary: 'Go back to your regular amount for that month (leaders)' })
  clearMonth(@CurrentUser() actor: AuthUser, @Param() raw: Record<string, string>) {
    return this.pledges.clearMonth(actor, parseSchema(monthParamSchema, raw).month);
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Every leader’s building project pledge, with their months (SUPER_ADMIN)' })
  list() {
    return this.pledges.list();
  }
}

import { Body, Controller, Get, Header, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { CHECK_IN_ROLES } from '../care-check-ins/care-check-ins.util';
import { parseSchema } from '../common/zod-parse.util';
import { LeaderPledgesService } from './leader-pledges.service';
import { savePledgeSchema } from './leader-pledges.schema';

/**
 * The building project pledge: leaders (every role above member, as for
 * check-ins) commit an amount. Only the Super Admin sees everyone's.
 */
@ApiTags('leader-pledges')
@Controller('leader-pledges/building')
@Roles(...CHECK_IN_ROLES)
@ApiBearerAuth('access-token')
export class LeaderPledgesController {
  constructor(private readonly pledges: LeaderPledgesService) {}

  @Get('mine')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Your own building project pledge, or null (leaders)' })
  mine(@CurrentUser() actor: AuthUser) {
    return this.pledges.mine(actor);
  }

  @Put('mine')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Make or change your building project pledge (leaders)' })
  save(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.pledges.save(actor, parseSchema(savePledgeSchema, body));
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Every leader’s building project pledge, with the total (SUPER_ADMIN)' })
  list() {
    return this.pledges.list();
  }
}

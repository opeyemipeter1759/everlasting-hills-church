import { Controller, Get, Header } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { WrappedService } from './wrapped.service';

/** Year Wrapped: the signed-in member's year and the church's award winners. */
@ApiTags('wrapped')
@ApiBearerAuth('access-token')
@Roles(Role.MEMBER)
@Controller('wrapped')
export class WrappedController {
  constructor(private readonly wrapped: WrappedService) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'My Year Wrapped (open 1 December to 31 January): Gathering, The Word, and the four awards with winners' })
  me(@CurrentUser() actor: AuthUser) {
    return this.wrapped.me(actor);
  }
}

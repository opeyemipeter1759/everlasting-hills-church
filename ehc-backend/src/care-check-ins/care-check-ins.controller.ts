import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { parseSchema } from '../common/zod-parse.util';
import { CareCheckInsPeopleService } from './care-check-ins-people.service';
import { CareCheckInsService } from './care-check-ins.service';
import { createCheckInSchema, feedQuerySchema, peopleQuerySchema, SUBJECT_KINDS } from './care-check-ins.schema';
import { CHECK_IN_ROLES } from './care-check-ins.util';
import { z } from 'zod';

const subjectSchema = z.object({ kind: z.enum(SUBJECT_KINDS), id: z.string().trim().min(1).max(80) });

/**
 * Care check-ins: leaders (every role above member) log conversations with
 * members and visitors. The full feed is the Audit Log's Check-ins tab, so it
 * follows the Audit Log's gate.
 */
@ApiTags('care-check-ins')
@Controller('care-check-ins')
@Roles(...CHECK_IN_ROLES)
@ApiBearerAuth('access-token')
export class CareCheckInsController {
  constructor(
    private readonly checkIns: CareCheckInsService,
    private readonly people: CareCheckInsPeopleService,
  ) {}

  @Get('people')
  @ApiOperation({ summary: 'Members and first-timers to check in on, by name, phone or email (leaders)' })
  searchPeople(@Query() raw: Record<string, string>) {
    return this.people.search(parseSchema(peopleQuerySchema, raw));
  }

  @Get('people/:kind/:id')
  @ApiOperation({ summary: 'One person and every check-in logged about them, newest first (leaders)' })
  history(@Param() raw: Record<string, string>) {
    const { kind, id } = parseSchema(subjectSchema, raw);
    return this.checkIns.history(kind, id);
  }

  @Post()
  @ApiOperation({ summary: 'Log a check-in; it is also posted on the person’s Follow Up thread (leaders)' })
  create(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.checkIns.create(actor, parseSchema(createCheckInSchema, body));
  }

  @Get('mine/summary')
  @ApiOperation({ summary: 'The caller’s own check-in figures: this week, this month, flagged, people (leaders)' })
  mineSummary(@CurrentUser() actor: AuthUser) {
    return this.checkIns.mineSummary(actor);
  }

  @Get('mine')
  @ApiOperation({ summary: 'The check-ins the caller logged, newest first (leaders)' })
  mine(@CurrentUser() actor: AuthUser, @Query() raw: Record<string, string>) {
    return this.checkIns.feed(actor, { ...parseSchema(feedQuerySchema, raw), mine: true });
  }

  @Get()
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Every check-in, newest first, with filters (SUPER_ADMIN)' })
  feed(@CurrentUser() actor: AuthUser, @Query() raw: Record<string, string>) {
    return this.checkIns.feed(actor, { ...parseSchema(feedQuerySchema, raw), mine: false });
  }

  @Get('authors')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'The leaders who have logged check-ins, for the filters (SUPER_ADMIN)' })
  authors() {
    return this.checkIns.authors();
  }

  @Get('summary')
  @Roles(Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Check-in figures for the last 30 days (SUPER_ADMIN)' })
  summary() {
    return this.checkIns.summary();
  }
}

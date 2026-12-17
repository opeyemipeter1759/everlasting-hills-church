import { Body, Controller, Delete, Get, Header, HttpCode, NotFoundException, Param, Patch, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { createCheckInSchema } from '../care-check-ins/care-check-ins.schema';
import { parseSchema } from '../common/zod-parse.util';
import { addLeaderSchema, generateSchema, setLeaderSchema } from './check-ups.schema';
import { CheckUpsService } from './check-ups.service';

/**
 * Check-ups: admins shuffle leaders onto members, workers and first-timers of
 * the same gender, review and approve; leaders see their own list and send
 * feedback on it. The leader routes are open to any member: the service only
 * ever returns or accepts the caller's own people, so someone added as a
 * check-up leader by name needs no role.
 */
@ApiTags('check-ups')
@Controller('check-ups')
@Roles(Role.ADMIN)
@ApiBearerAuth('access-token')
export class CheckUpsController {
  constructor(private readonly checkUps: CheckUpsService) {}

  @Get('mine')
  @Roles(Role.MEMBER)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'The people I am checking up on in the round in force, with my feedback on each' })
  mine(@CurrentUser() actor: AuthUser) {
    return this.checkUps.mine(actor);
  }

  @Get('eligible')
  @Roles(Role.MEMBER)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Whether to show me My Check-ups: a leader by role or by name, or someone with people assigned' })
  eligible(@CurrentUser() actor: AuthUser) {
    return this.checkUps.eligible(actor);
  }

  @Post('mine/feedback')
  @Roles(Role.MEMBER)
  @ApiOperation({ summary: 'Feedback on someone on my check-up list; logged as a check-in on their Follow Up thread' })
  feedback(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.checkUps.sendFeedback(actor, parseSchema(createCheckInSchema, body));
  }

  @Get('admin')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'The newest round with everyone in it, feedback so far, and the leaders (ADMIN+)' })
  view() {
    return this.checkUps.adminView();
  }

  @Get('admin/export')
  @ApiProduces('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  @ApiOperation({ summary: 'The newest round as an Excel file: everyone, their leader and feedback, and a sheet per leader (ADMIN+)' })
  async export(@Res() res: Response) {
    const file = await this.checkUps.exportWorkbook();
    if (!file) throw new NotFoundException('There is no round to export yet');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="check-ups-${file.month}.xlsx"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(file.buffer);
  }

  @Post('admin/generate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Shuffle a new draft round, same gender only; replaces a draft under review (ADMIN+)' })
  generate(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.checkUps.generate(actor, parseSchema(generateSchema, body));
  }

  @Post('admin/leaders')
  @HttpCode(200)
  @ApiOperation({ summary: 'Add a member as a check-up leader by name; they need no role (ADMIN+)' })
  addLeader(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.checkUps.addLeader(actor, parseSchema(addLeaderSchema, body).memberId);
  }

  @Delete('admin/leaders/:memberId')
  @ApiOperation({ summary: 'Take a leader added by name off the list (ADMIN+)' })
  removeLeader(@Param('memberId') memberId: string) {
    return this.checkUps.removeLeader(memberId);
  }

  @Patch('admin/assignments/:id')
  @ApiOperation({ summary: 'Give a person another leader of their gender, or none; emails the new leader if approved (ADMIN+)' })
  setLeader(@Param('id') id: string, @Body() body: unknown) {
    return this.checkUps.setLeader(id, parseSchema(setLeaderSchema, body).leaderId);
  }

  @Delete('admin/assignments/:id')
  @ApiOperation({ summary: 'Take a person out of the round (ADMIN+)' })
  remove(@Param('id') id: string) {
    return this.checkUps.remove(id);
  }

  @Post('admin/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve the draft and email every leader their list (ADMIN+)' })
  approve(@CurrentUser() actor: AuthUser) {
    return this.checkUps.approve(actor);
  }

  @Post('admin/discard')
  @HttpCode(200)
  @ApiOperation({ summary: 'Throw the draft away; the round in force carries on (ADMIN+)' })
  discard() {
    return this.checkUps.discard();
  }
}

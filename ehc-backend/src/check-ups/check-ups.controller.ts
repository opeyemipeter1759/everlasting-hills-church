import { Body, Controller, Delete, Get, Header, HttpCode, NotFoundException, Param, Patch, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { CHECK_IN_ROLES } from '../care-check-ins/care-check-ins.util';
import { parseSchema } from '../common/zod-parse.util';
import { generateSchema, setLeaderSchema } from './check-ups.schema';
import { CheckUpsService } from './check-ups.service';

/**
 * Check-ups: admins shuffle leaders onto members, workers and first-timers of
 * the same gender, review and approve; leaders see their own list. Feedback
 * itself is posted to /care-check-ins.
 */
@ApiTags('check-ups')
@Controller('check-ups')
@Roles(Role.ADMIN)
@ApiBearerAuth('access-token')
export class CheckUpsController {
  constructor(private readonly checkUps: CheckUpsService) {}

  @Get('mine')
  @Roles(...CHECK_IN_ROLES)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'The people I am checking up on in the round in force, with my feedback on each (leaders)' })
  mine(@CurrentUser() actor: AuthUser) {
    return this.checkUps.mine(actor);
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
    const buffer = await this.checkUps.exportWorkbook();
    if (!buffer) throw new NotFoundException('There is no round to export yet');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="check-ups.xlsx"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buffer);
  }

  @Post('admin/generate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Shuffle a new draft round, same gender only; replaces a draft under review (ADMIN+)' })
  generate(@CurrentUser() actor: AuthUser, @Body() body: unknown) {
    return this.checkUps.generate(actor, parseSchema(generateSchema, body));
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

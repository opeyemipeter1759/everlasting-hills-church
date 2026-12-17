import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user';
import { parseSchema } from '../common/zod-parse.util';
import { addLeaderSchema, campaignSchema, monthQuerySchema, settingsSchema } from './leader-pledges.schema';
import { PledgeAdminService } from './pledge-admin.service';
import { PledgeEligibilityService } from './pledge-eligibility.service';
import { PledgePaymentsService } from './pledge-payments.service';

/**
 * Leaders' pledges for the Pastor, Admin and Super Admin (ADMIN and above by
 * the role hierarchy). Unit leads and other leaders cannot reach any of it.
 */
@ApiTags('leader-pledges')
@Controller('leader-pledges/admin')
@Roles(Role.ADMIN)
@ApiBearerAuth('access-token')
export class PledgeAdminController {
  constructor(
    private readonly admin: PledgeAdminService,
    private readonly payments: PledgePaymentsService,
    private readonly eligibility: PledgeEligibilityService,
  ) {}

  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'A month of a campaign: coverage, money in, each leader’s standing, who has not pledged (ADMIN+)' })
  overview(@Query() raw: Record<string, string>) {
    return this.admin.overview(parseSchema(monthQuerySchema, raw));
  }

  @Get('history')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Every month of a campaign: expected against received (ADMIN+)' })
  history(@Query() raw: Record<string, string>) {
    return this.admin.history(parseSchema(monthQuerySchema, raw));
  }

  @Get('campaigns')
  @ApiOperation({ summary: 'All pledge campaigns (ADMIN+)' })
  campaigns() {
    return this.admin.campaigns();
  }

  @Post('campaigns')
  @ApiOperation({ summary: 'Create a campaign as a draft (ADMIN+)' })
  createCampaign(@Body() body: unknown, @CurrentUser() actor: AuthUser) {
    return this.admin.createCampaign(parseSchema(campaignSchema, body), actor);
  }

  @Put('campaigns/:id')
  @ApiOperation({ summary: 'Edit a campaign’s title, target, minimum pledge and months (ADMIN+)' })
  updateCampaign(@Param('id') id: string, @Body() body: unknown) {
    return this.admin.updateCampaign(id, parseSchema(campaignSchema, body));
  }

  @Post('campaigns/:id/activate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Open a campaign for pledges; only one can be active (ADMIN+)' })
  activate(@Param('id') id: string) {
    return this.admin.activateCampaign(id);
  }

  @Post('campaigns/:id/close')
  @HttpCode(200)
  @ApiOperation({ summary: 'Close a campaign (ADMIN+)' })
  close(@Param('id') id: string) {
    return this.admin.closeCampaign(id);
  }

  @Get('pledges/:id/payments')
  @ApiOperation({ summary: 'Every payment on one leader\'s pledge, with who recorded it and whether a statement is attached (ADMIN+)' })
  pledgePayments(@Param('id') id: string) {
    return this.payments.forPledge(id);
  }

  @Get('payments/:id/statement')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'A ten-minute link to the bank statement a leader attached (ADMIN+)' })
  statement(@Param('id') id: string) {
    return this.payments.statementLink(id);
  }

  @Delete('payments/:id')
  @ApiOperation({ summary: 'Remove a payment recorded by mistake (not online ones) (ADMIN+)' })
  removePayment(@Param('id') id: string) {
    return this.payments.remove(id);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Which roles count as leaders for pledging (ADMIN+)' })
  async settings() {
    return { eligibleRoles: await this.eligibility.eligibleRoles() };
  }

  @Put('settings')
  @ApiOperation({ summary: 'Set which roles count as leaders for pledging (ADMIN+)' })
  async saveSettings(@Body() body: unknown, @CurrentUser() actor: AuthUser) {
    const { eligibleRoles } = parseSchema(settingsSchema, body);
    await this.eligibility.setEligibleRoles(eligibleRoles, actor);
    return { eligibleRoles };
  }

  @Get('leaders')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'People named as leaders for pledging without a role (ADMIN+)' })
  leaders() {
    return this.eligibility.namedLeaders();
  }

  @Post('leaders')
  @ApiOperation({ summary: 'Name a member as a leader for pledging: no role, unit or admin access (ADMIN+)' })
  addLeader(@Body() body: unknown, @CurrentUser() actor: AuthUser) {
    return this.eligibility.addLeader(parseSchema(addLeaderSchema, body).profileId, actor);
  }

  @Delete('leaders/:profileId')
  @ApiOperation({ summary: 'Stop counting someone as a named leader; their pledge and payments are kept (ADMIN+)' })
  removeLeader(@Param('profileId') profileId: string) {
    return this.eligibility.removeLeader(profileId);
  }
}

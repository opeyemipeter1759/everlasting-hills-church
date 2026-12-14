import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { EffectiveRolesService } from '../auth/effective-roles.service';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';

/** Pastor, Admin Head (today's admin role), Admin (legacy grants) and Unit Lead. */
export const DEFAULT_ELIGIBLE: Role[] = [Role.PASTOR, Role.ADMIN_HEAD, Role.ADMIN, Role.UNIT_LEAD];

export interface Leader {
  profileId: string;
  name: string;
  email: string | null;
  phone: string | null;
}

/**
 * Who counts as a leader for pledging: anyone holding one of the church's
 * eligible roles (a setting, default Pastor, Admin, Unit Lead). Roles come from
 * the role grant and assignment rows on every request, never from the token.
 */
@Injectable()
export class PledgeEligibilityService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly roles: EffectiveRolesService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async eligibleRoles(): Promise<Role[]> {
    const row = await this.prisma.pledgeSettings.findUnique({ where: { tenantId: this.tenantId } });
    return row?.eligibleRoles?.length ? row.eligibleRoles : DEFAULT_ELIGIBLE;
  }

  async setEligibleRoles(roles: Role[], actor: AuthUser) {
    return this.prisma.pledgeSettings.upsert({
      where: { tenantId: this.tenantId },
      create: { tenantId: this.tenantId, eligibleRoles: roles, updatedById: actor.profileId },
      update: { eligibleRoles: roles, updatedById: actor.profileId },
    });
  }

  /** Whether this person may pledge, from their roles as they stand now. */
  async isEligible(actor: AuthUser): Promise<boolean> {
    if (!actor.profileId) return false;
    const [eligible, held] = await Promise.all([this.eligibleRoles(), this.roles.getEffectiveRoles(actor.profileId)]);
    return held.roles.some((r) => eligible.includes(r));
  }

  async assertEligible(actor: AuthUser): Promise<string> {
    if (!(await this.isEligible(actor))) throw new ForbiddenException('Pledging is for church leaders');
    return actor.profileId!;
  }

  /** Everyone eligible today, with name and contact, for "who has not pledged" and reminders. */
  async listEligible(): Promise<Leader[]> {
    const t = { tenantId: this.tenantId, endedAt: null };
    const pick = { select: { userId: true } } as const;
    const rows = await Promise.all([
      this.prisma.roleGrant.findMany({ where: t, ...pick }),
      this.prisma.unitLeadAssignment.findMany({ where: t, ...pick }),
      this.prisma.departmentHead.findMany({ where: t, ...pick }),
      this.prisma.departmentHod.findMany({ where: t, ...pick }),
      this.prisma.headUsherAssignment.findMany({ where: t, ...pick }),
      this.prisma.financeHeadAssignment.findMany({ where: t, ...pick }),
      this.prisma.firstTimerContactAssignment.findMany({ where: t, ...pick }),
      this.prisma.marriageMinistryAssignment.findMany({ where: t, ...pick }),
    ]);
    const candidates = [...new Set(rows.flat().map((r) => r.userId))];
    if (!candidates.length) return [];
    const [eligible, held] = await Promise.all([this.eligibleRoles(), this.roles.getEffectiveRolesBatch(candidates)]);
    const ids = candidates.filter((id) => held.get(id)?.roles.some((r) => eligible.includes(r)));
    const members = await this.prisma.member.findMany({
      where: { profileId: { in: ids } },
      select: { profileId: true, firstName: true, lastName: true, email: true, phone: true },
    });
    const byProfile = new Map(members.map((m) => [m.profileId, m]));
    return ids
      .map((id) => {
        const m = byProfile.get(id);
        return {
          profileId: id,
          name: m ? `${m.firstName} ${m.lastName ?? ''}`.trim() : 'Leader without a member record',
          email: m?.email ?? null,
          phone: m?.phone ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}

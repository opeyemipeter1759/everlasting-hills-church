import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EffectiveRolesService } from '../auth/effective-roles.service';
import { isLeader } from '../care-check-ins/care-check-ins.util';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeGender, type Category, type DealSubject, type Gender } from './check-ups.util';

export interface PoolLeader {
  id: string;
  profileId: string;
  name: string;
  firstName: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  gender: Gender | null;
}

/**
 * Who checks up on whom. Leaders are active members holding any role beyond
 * member (the same people the check-in form accepts feedback from). The rest
 * are split into workers (on a unit's roster), members (everyone else active),
 * and first-timers who came recently and have not become members.
 */
@Injectable()
export class CheckUpsPoolService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly roles: EffectiveRolesService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  /** Every active leader, by name. */
  async leaders(): Promise<PoolLeader[]> {
    const active = { endedAt: null };
    const sel = { select: { userId: true } } as const;
    const rows = await Promise.all([
      this.prisma.roleGrant.findMany({ where: active, ...sel }),
      this.prisma.unitLeadAssignment.findMany({ where: active, ...sel }),
      this.prisma.departmentHead.findMany({ where: active, ...sel }),
      this.prisma.departmentHod.findMany({ where: active, ...sel }),
      this.prisma.headUsherAssignment.findMany({ where: active, ...sel }),
      this.prisma.financeHeadAssignment.findMany({ where: active, ...sel }),
      this.prisma.firstTimerContactAssignment.findMany({ where: active, ...sel }),
      this.prisma.marriageMinistryAssignment.findMany({ where: active, ...sel }),
    ]);
    const candidates = [...new Set(rows.flat().map((r) => r.userId))];
    // A grant of MEMBER alone is not a leader: the effective roles settle it, as they do for check-ins.
    const effective = await this.roles.getEffectiveRolesBatch(candidates);
    const profileIds = candidates.filter((id) => isLeader({ effectiveRoles: effective.get(id)?.roles ?? [] }));
    if (!profileIds.length) return [];

    const members = await this.prisma.member.findMany({
      where: { tenantId: this.tenantId, status: 'ACTIVE', profileId: { in: profileIds } },
      select: { id: true, profileId: true, firstName: true, lastName: true, email: true, phone: true, photoUrl: true, gender: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    return members.map((m) => ({
      id: m.id,
      profileId: m.profileId,
      name: `${m.firstName} ${m.lastName}`.trim(),
      firstName: m.firstName,
      email: m.email,
      phone: m.phone,
      photoUrl: m.photoUrl,
      gender: normalizeGender(m.gender),
    }));
  }

  /** The people to shuffle, from the chosen groups. Leaders are never in it: they are the ones checking. */
  async subjects(groups: readonly Category[], visitorDays: number, leaderIds: ReadonlySet<string>): Promise<DealSubject[]> {
    const want = new Set(groups);
    const out: DealSubject[] = [];

    if (want.has('MEMBER') || want.has('WORKER')) {
      const members = await this.prisma.member.findMany({
        where: { tenantId: this.tenantId, status: 'ACTIVE' },
        select: { id: true, gender: true, _count: { select: { UnitMember: true } } },
      });
      for (const m of members) {
        if (leaderIds.has(m.id)) continue;
        const category: Category = m._count.UnitMember > 0 ? 'WORKER' : 'MEMBER';
        if (want.has(category)) out.push({ kind: 'MEMBER', id: m.id, category, gender: normalizeGender(m.gender) });
      }
    }

    if (want.has('VISITOR')) {
      const since = new Date(Date.now() - visitorDays * 86_400_000);
      const visitors = await this.prisma.visitor.findMany({
        where: { tenantId: this.tenantId, convertedToMemberId: null, submittedAt: { gte: since } },
        select: { id: true, gender: true },
      });
      for (const v of visitors) out.push({ kind: 'VISITOR', id: v.id, category: 'VISITOR', gender: normalizeGender(v.gender) });
    }
    return out;
  }
}

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { PeopleQuery, SubjectKind } from './care-check-ins.schema';
import { fullName } from './care-check-ins.util';

/** Someone a check-in can be about, with where they belong in the church. */
export interface CheckInPerson {
  kind: SubjectKind;
  id: string;
  name: string;
  photoUrl: string | null;
  phone: string | null;
  email: string | null;
  /** The units they serve in (members), or the team following them up. */
  groups: string[];
  /** "Member", "Inactive member", "First-timer"… */
  label: string;
  lastCheckInAt: string | null;
  checkInCount: number;
}

const key = (kind: string, id: string) => `${kind}:${id}`;

const MEMBER_LABEL: Record<string, string> = {
  ACTIVE: 'Member',
  INACTIVE: 'Inactive member',
  TRANSFERRED: 'Transferred',
  DECEASED: 'Deceased',
  OPTED_OUT: 'Opted out',
};

/** Finds and describes the members and first-timers check-ins are about. */
@Injectable()
export class CareCheckInsPeopleService {
  private readonly tenantId: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  /** Members and first-timers by name, phone or email. A first-timer who became a member appears once, as the member. */
  async search(q: PeopleQuery): Promise<CheckInPerson[]> {
    const term = q.search?.trim();
    const words = term ? term.split(/\s+/).slice(0, 3) : [];
    const nameMatch = (w: string) => ({
      OR: [
        { firstName: { contains: w, mode: 'insensitive' as const } },
        { lastName: { contains: w, mode: 'insensitive' as const } },
        { phone: { contains: w } },
        { email: { contains: w, mode: 'insensitive' as const } },
      ],
    });
    const where = words.length ? { AND: words.map(nameMatch) } : {};
    const take = q.take;

    const [members, visitors] = await Promise.all([
      q.kind === 'VISITOR'
        ? []
        : this.prisma.member.findMany({
            where: { tenantId: this.tenantId, status: { not: 'DECEASED' }, ...where },
            select: { id: true },
            orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
            take,
          }),
      q.kind === 'MEMBER'
        ? []
        : this.prisma.visitor.findMany({
            where: { tenantId: this.tenantId, convertedToMemberId: null, ...where },
            select: { id: true },
            orderBy: { submittedAt: 'desc' },
            take,
          }),
    ]);
    const subjects = [
      ...members.map((m) => ({ kind: 'MEMBER' as const, id: m.id })),
      ...visitors.map((v) => ({ kind: 'VISITOR' as const, id: v.id })),
    ];
    const described = await this.describe(subjects);
    return subjects
      .map((s) => described.get(key(s.kind, s.id)))
      .filter((p): p is CheckInPerson => !!p)
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, take);
  }

  async one(kind: SubjectKind, id: string): Promise<CheckInPerson | null> {
    return (await this.describe([{ kind, id }])).get(key(kind, id)) ?? null;
  }

  /** Names, faces, groups and check-in counts for a set of people, keyed "KIND:id". */
  async describe(subjects: { kind: string; id: string }[]): Promise<Map<string, CheckInPerson>> {
    const memberIds = [...new Set(subjects.filter((s) => s.kind === 'MEMBER').map((s) => s.id))];
    const visitorIds = [...new Set(subjects.filter((s) => s.kind === 'VISITOR').map((s) => s.id))];
    const t = this.tenantId;

    const [members, visitors, stats] = await Promise.all([
      memberIds.length
        ? this.prisma.member.findMany({
            where: { tenantId: t, id: { in: memberIds } },
            select: {
              id: true, firstName: true, lastName: true, photoUrl: true, phone: true, email: true, status: true,
              UnitMember: { select: { Unit: { select: { name: true } } } },
            },
          })
        : [],
      visitorIds.length
        ? this.prisma.visitor.findMany({
            where: { tenantId: t, id: { in: visitorIds } },
            select: {
              id: true, firstName: true, lastName: true, phone: true, email: true,
              FollowUpEntry: { select: { Unit: { select: { name: true } } } },
            },
          })
        : [],
      this.stats([...memberIds, ...visitorIds]),
    ]);

    const out = new Map<string, CheckInPerson>();
    const withStats = (p: Omit<CheckInPerson, 'lastCheckInAt' | 'checkInCount'>): CheckInPerson => {
      const s = stats.get(key(p.kind, p.id));
      return { ...p, lastCheckInAt: s?.last?.toISOString() ?? null, checkInCount: s?.count ?? 0 };
    };
    for (const m of members) {
      out.set(key('MEMBER', m.id), withStats({
        kind: 'MEMBER', id: m.id, name: fullName(m), photoUrl: m.photoUrl, phone: m.phone, email: m.email,
        groups: m.UnitMember.map((u) => u.Unit.name).sort(), label: MEMBER_LABEL[m.status] ?? 'Member',
      }));
    }
    for (const v of visitors) {
      out.set(key('VISITOR', v.id), withStats({
        kind: 'VISITOR', id: v.id, name: fullName(v), photoUrl: null, phone: v.phone, email: v.email,
        groups: v.FollowUpEntry.map((e) => e.Unit.name), label: 'First-timer',
      }));
    }
    return out;
  }

  /** How many check-ins each person has had, and the latest. */
  private async stats(subjectIds: string[]): Promise<Map<string, { count: number; last: Date | null }>> {
    if (!subjectIds.length) return new Map();
    const rows = await this.prisma.careCheckIn.groupBy({
      by: ['subjectKind', 'subjectId'],
      where: { tenantId: this.tenantId, subjectId: { in: subjectIds } },
      _count: { _all: true },
      _max: { contactedAt: true },
    });
    return new Map(rows.map((r) => [key(r.subjectKind, r.subjectId), { count: r._count._all, last: r._max.contactedAt }]));
  }
}

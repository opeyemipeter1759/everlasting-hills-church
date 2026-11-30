import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type CareCheckIn } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import type { Env } from '../config/env.validation';
import { currentSubject } from '../follow-up/services/follow-up-subject.util';
import { PrismaService } from '../prisma/prisma.service';
import { CareCheckInsPeopleService, type CheckInPerson } from './care-check-ins-people.service';
import { MOODS, type CreateCheckIn, type FeedQuery, type SubjectKind } from './care-check-ins.schema';
import { dayStart, fullName, isLeader, threadBody } from './care-check-ins.util';

/** A check-in as the dashboard shows it: who it was about and who logged it. */
export interface CheckInView {
  id: string;
  channel: string;
  mood: string;
  topics: string[];
  note: string;
  needsFollowUp: boolean;
  contactedAt: string;
  createdAt: string;
  person: CheckInPerson | null;
  subject: { kind: string; id: string };
  author: { profileId: string; name: string; photoUrl: string | null };
}

function parseCursor(cursor: string | undefined): { at: Date; id: string } | null {
  if (!cursor) return null;
  const [at, id] = cursor.split('|');
  const date = new Date(at);
  if (!id || Number.isNaN(date.getTime())) throw new BadRequestException('That page link is not valid');
  return { at: date, id };
}

/**
 * Leaders' check-ins with members and visitors. Logging one also posts it on
 * the person's Follow Up thread, so it shows wherever that thread does (the
 * Master List, the pipeline drawer) under the logger's name.
 */
@Injectable()
export class CareCheckInsService {
  private readonly tenantId: string;
  private readonly logger = new Logger(CareCheckInsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly people: CareCheckInsPeopleService,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
  }

  async create(actor: AuthUser, input: CreateCheckIn): Promise<CheckInView> {
    if (!actor.profileId || !isLeader(actor)) throw new ForbiddenException('Only leaders can log check-ins');
    // A first-timer who has since become a member is checked in on as the member.
    const subject = await currentSubject(this.prisma, this.tenantId, { kind: input.subjectKind, id: input.subjectId });
    if (!(await this.people.one(subject.kind as SubjectKind, subject.id))) throw new NotFoundException('That person could not be found');

    const id = randomUUID();
    const contactedAt = input.contactedAt ?? new Date();
    const data = {
      id,
      tenantId: this.tenantId,
      subjectKind: subject.kind,
      subjectId: subject.id,
      authorId: actor.profileId,
      channel: input.channel,
      mood: input.mood,
      topics: [...new Set(input.topics)],
      note: input.note,
      needsFollowUp: input.needsFollowUp,
      contactedAt,
    };
    const note = {
      id: `checkin-${id}`,
      tenantId: this.tenantId,
      subjectKind: subject.kind,
      subjectId: subject.id,
      authorId: actor.profileId,
      body: threadBody(data),
    };
    // Both or neither: a check-in missing from the thread is the bug this feature exists to prevent.
    const [row] = await this.prisma.$transaction([
      this.prisma.careCheckIn.create({ data }),
      this.prisma.followUpNote.create({ data: note }),
    ]);
    this.logger.log(`Check-in ${id} on ${subject.kind}:${subject.id} by ${actor.profileId}`);
    return (await this.view([row]))[0];
  }

  /** Everything logged about one person, newest first. */
  async history(kind: SubjectKind, id: string) {
    const subject = await currentSubject(this.prisma, this.tenantId, { kind, id });
    const person = await this.people.one(subject.kind as SubjectKind, subject.id);
    if (!person) throw new NotFoundException('That person could not be found');
    const rows = await this.prisma.careCheckIn.findMany({
      where: { tenantId: this.tenantId, subjectKind: subject.kind, subjectId: subject.id },
      orderBy: [{ contactedAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    return { person, items: await this.view(rows) };
  }

  /** The check-in feed, newest first, with filters. `mine` limits it to the caller's own. */
  async feed(actor: AuthUser, q: FeedQuery): Promise<{ items: CheckInView[]; nextCursor: string | null }> {
    const where: Prisma.CareCheckInWhereInput = { tenantId: this.tenantId };
    const and: Prisma.CareCheckInWhereInput[] = [];
    if (q.mine) where.authorId = actor.profileId ?? '__none__';
    else if (q.author) where.authorId = q.author;
    if (q.mood) where.mood = q.mood;
    if (q.channel) where.channel = q.channel;
    if (q.kind) where.subjectKind = q.kind;
    if (q.needsFollowUp !== undefined) where.needsFollowUp = q.needsFollowUp;
    if (q.from) and.push({ contactedAt: { gte: dayStart(q.from) } });
    if (q.to) and.push({ contactedAt: { lt: new Date(dayStart(q.to).getTime() + 86_400_000) } });
    if (q.search) and.push(await this.searchFilter(q.search));
    const cursor = parseCursor(q.cursor);
    if (cursor) {
      and.push({ OR: [{ contactedAt: { lt: cursor.at } }, { contactedAt: cursor.at, id: { lt: cursor.id } }] });
    }
    if (and.length) where.AND = and;

    const rows = await this.prisma.careCheckIn.findMany({
      where,
      orderBy: [{ contactedAt: 'desc' }, { id: 'desc' }],
      take: q.take + 1,
    });
    const page = rows.slice(0, q.take);
    const last = rows.length > q.take ? page[page.length - 1] : null;
    return {
      items: await this.view(page),
      nextCursor: last ? `${last.contactedAt.toISOString()}|${last.id}` : null,
    };
  }

  /** Matches the note, or anyone involved by name: the person checked on, or the leader who logged it. */
  private async searchFilter(search: string): Promise<Prisma.CareCheckInWhereInput> {
    const nameWhere = {
      tenantId: this.tenantId,
      OR: search.split(/\s+/).slice(0, 3).flatMap((w) => [
        { firstName: { contains: w, mode: 'insensitive' as const } },
        { lastName: { contains: w, mode: 'insensitive' as const } },
      ]),
    };
    const [members, visitors] = await Promise.all([
      this.prisma.member.findMany({ where: nameWhere, select: { id: true, profileId: true }, take: 200 }),
      this.prisma.visitor.findMany({ where: nameWhere, select: { id: true }, take: 200 }),
    ]);
    return {
      OR: [
        { note: { contains: search, mode: 'insensitive' } },
        { subjectKind: 'MEMBER', subjectId: { in: members.map((m) => m.id) } },
        { subjectKind: 'VISITOR', subjectId: { in: visitors.map((v) => v.id) } },
        { authorId: { in: members.map((m) => m.profileId) } },
      ],
    };
  }

  /** The leaders who have logged check-ins, for the Audit page's filter. */
  async authors() {
    const rows = await this.prisma.careCheckIn.groupBy({
      by: ['authorId'],
      where: { tenantId: this.tenantId },
      _count: { _all: true },
    });
    const names = await this.authorsById(rows.map((r) => r.authorId));
    return rows
      .map((r) => ({ profileId: r.authorId, name: names.get(r.authorId)?.name ?? 'Former leader', count: r._count._all }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Headline figures for the Audit page: the last 30 days. */
  async summary() {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const where = { tenantId: this.tenantId, contactedAt: { gte: since } };
    const [total, needsFollowUp, people, leaders, moods] = await Promise.all([
      this.prisma.careCheckIn.count({ where }),
      this.prisma.careCheckIn.count({ where: { ...where, needsFollowUp: true } }),
      this.prisma.careCheckIn.groupBy({ by: ['subjectKind', 'subjectId'], where }),
      this.prisma.careCheckIn.groupBy({ by: ['authorId'], where }),
      this.prisma.careCheckIn.groupBy({ by: ['mood'], where, _count: { _all: true } }),
    ]);
    const byMood = Object.fromEntries(MOODS.map((m) => [m, moods.find((r) => r.mood === m)?._count._all ?? 0])) as Record<string, number>;
    const struggling = byMood.STRUGGLING + byMood.URGENT;
    return { days: 30, total, needsFollowUp, struggling, people: people.length, leaders: leaders.length, byMood };
  }

  /** The caller's own figures, for the card on their dashboard. */
  async mineSummary(actor: AuthUser) {
    const authorId = actor.profileId ?? '__none__';
    const base = { tenantId: this.tenantId, authorId };
    const now = Date.now();
    const [week, month, flagged, people] = await Promise.all([
      this.prisma.careCheckIn.count({ where: { ...base, contactedAt: { gte: new Date(now - 7 * 86_400_000) } } }),
      this.prisma.careCheckIn.count({ where: { ...base, contactedAt: { gte: new Date(now - 30 * 86_400_000) } } }),
      this.prisma.careCheckIn.count({ where: { ...base, needsFollowUp: true, contactedAt: { gte: new Date(now - 30 * 86_400_000) } } }),
      this.prisma.careCheckIn.groupBy({ by: ['subjectKind', 'subjectId'], where: base }),
    ]);
    return { week, month, flagged, people: people.length };
  }

  private async authorsById(profileIds: string[]) {
    const rows = profileIds.length
      ? await this.prisma.member.findMany({
          where: { profileId: { in: [...new Set(profileIds)] } },
          select: { profileId: true, firstName: true, lastName: true, photoUrl: true },
        })
      : [];
    return new Map(rows.map((r) => [r.profileId, { name: fullName(r), photoUrl: r.photoUrl }]));
  }

  private async view(rows: CareCheckIn[]): Promise<CheckInView[]> {
    const [people, authors] = await Promise.all([
      this.people.describe(rows.map((r) => ({ kind: r.subjectKind, id: r.subjectId }))),
      this.authorsById(rows.map((r) => r.authorId)),
    ]);
    return rows.map((r) => ({
      id: r.id,
      channel: r.channel,
      mood: r.mood,
      topics: r.topics,
      note: r.note,
      needsFollowUp: r.needsFollowUp,
      contactedAt: r.contactedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
      person: people.get(`${r.subjectKind}:${r.subjectId}`) ?? null,
      subject: { kind: r.subjectKind, id: r.subjectId },
      author: {
        profileId: r.authorId,
        name: authors.get(r.authorId)?.name ?? 'Former leader',
        photoUrl: authors.get(r.authorId)?.photoUrl ?? null,
      },
    }));
  }
}

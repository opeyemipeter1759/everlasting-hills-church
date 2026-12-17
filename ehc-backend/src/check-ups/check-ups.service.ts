import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CheckUpRoundStatus, type CheckUpAssignment, type CheckUpRound } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { AuthUser } from '../auth/types/auth-user';
import { CareCheckInsPeopleService, type CheckInPerson } from '../care-check-ins/care-check-ins-people.service';
import { CareCheckInsService } from '../care-check-ins/care-check-ins.service';
import type { CreateCheckIn } from '../care-check-ins/care-check-ins.schema';
import { isLeader } from '../care-check-ins/care-check-ins.util';
import type { Env } from '../config/env.validation';
import { MailDispatcher } from '../jobs/mail-dispatcher';
import { buildCheckUpAssignedEmail, type CheckUpPersonLine } from '../notifications/templates/check-up-assigned.email';
import { PrismaService } from '../prisma/prisma.service';
import { checkUpsWorkbook } from './check-ups-export';
import { CheckUpsPoolService, type PoolLeader } from './check-ups-pool.service';
import type { GenerateRound } from './check-ups.schema';
import { deal, monthLabel, monthRange, type Category } from './check-ups.util';

export const GROUP_LABEL: Record<string, string> = { MEMBER: 'Member', WORKER: 'Worker', VISITOR: 'First-timer' };

/** What the leader has sent back about this person during the round's month. */
export interface CheckUpFeedback {
  count: number;
  lastAt: string | null;
  lastMood: string | null;
  lastNote: string | null;
  needsFollowUp: boolean;
}

export interface CheckUpAssignmentView {
  id: string;
  category: string;
  gender: string | null;
  notifiedAt: string | null;
  subject: { kind: string; id: string };
  person: CheckInPerson | null;
  leader: { id: string; name: string; photoUrl: string | null; gender: string | null } | null;
  feedback: CheckUpFeedback;
}

const NO_FEEDBACK: CheckUpFeedback = { count: 0, lastAt: null, lastMood: null, lastNote: null, needsFollowUp: false };

/**
 * Check-up rounds. An admin shuffles leaders onto members, workers and
 * first-timers (men with men, women with women), reviews and changes the
 * draft, then approves it: every leader is emailed their list and sees it on
 * their Check-ups page. Their feedback is an ordinary check-in, so it also
 * lands on the person's Follow Up thread and the Leader feedback page.
 */
@Injectable()
export class CheckUpsService {
  private readonly tenantId: string;
  private readonly appUrl: string;
  private readonly logger = new Logger(CheckUpsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pool: CheckUpsPoolService,
    private readonly people: CareCheckInsPeopleService,
    private readonly checkIns: CareCheckInsService,
    private readonly mail: MailDispatcher,
    config: ConfigService<Env, true>,
  ) {
    this.tenantId = config.get('DEFAULT_TENANT_ID', { infer: true });
    this.appUrl = (config.get('FRONTEND_URL', { infer: true }) ?? 'https://www.everlastinghills.church').replace(/\/$/, '');
  }

  // ── Admin ─────────────────────────────────────────────────────────────────

  /** The newest round (a draft under review, or the one in force) with everyone in it, and the leaders to choose from. */
  async adminView() {
    const leaders = await this.pool.leaders();
    const round = await this.latest();
    const inForce = round?.status === CheckUpRoundStatus.DRAFT ? await this.latest(CheckUpRoundStatus.APPROVED) : null;
    const leaderList = leaders.map((l) => ({ id: l.id, name: l.name, photoUrl: l.photoUrl, gender: l.gender, added: l.added }));
    if (!round) return { round: null, inForce: null, leaders: leaderList };

    const rows = await this.prisma.checkUpAssignment.findMany({ where: { roundId: round.id }, orderBy: { createdAt: 'asc' } });
    const items = await this.view(round, rows, leaders);
    return {
      round: this.roundSummary(round),
      inForce: inForce ? { ...this.roundSummary(inForce), count: await this.prisma.checkUpAssignment.count({ where: { roundId: inForce.id } }) } : null,
      leaders: leaderList.map((l) => ({ ...l, count: rows.filter((r) => r.leaderId === l.id).length })),
      items,
    };
  }

  /** The newest round as an Excel workbook, or null when there is no round yet. */
  async exportWorkbook(): Promise<{ buffer: Buffer; month: string } | null> {
    const view = await this.adminView();
    return view.round ? { buffer: checkUpsWorkbook(view.items ?? []), month: view.round.month } : null;
  }

  /** Add a member as a check-up leader by name: they need no role or unit. */
  async addLeader(actor: AuthUser, memberId: string) {
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, tenantId: this.tenantId },
      select: { id: true, status: true, firstName: true, lastName: true },
    });
    if (!member) throw new NotFoundException('That member could not be found');
    if (member.status !== 'ACTIVE') throw new BadRequestException(`${member.firstName} is not an active member.`);
    await this.prisma.checkUpLeader.upsert({
      where: { tenantId_memberId: { tenantId: this.tenantId, memberId } },
      create: { tenantId: this.tenantId, memberId, addedById: actor.profileId ?? actor.userId },
      update: {},
    });
    this.logger.log(`Check-up leader ${memberId} added by ${actor.email}`);
    return this.adminView();
  }

  /** Take a leader added by name off the list. People already given to them keep them until moved. */
  async removeLeader(memberId: string) {
    await this.prisma.checkUpLeader.deleteMany({ where: { tenantId: this.tenantId, memberId } });
    return this.adminView();
  }

  /** Shuffle a new draft. A draft already under review is replaced; the round in force stays in force until this one is approved. */
  async generate(actor: AuthUser, input: GenerateRound) {
    const allLeaders = await this.pool.leaders();
    const excluded = new Set(input.excludeLeaderIds);
    const leaders = allLeaders.filter((l) => !excluded.has(l.id));
    if (!leaders.some((l) => l.gender)) {
      throw new BadRequestException('No leaders with a gender on record to assign. Add their gender on their profile first.');
    }
    const subjects = await this.pool.subjects(input.groups, input.visitorDays, new Set(allLeaders.map((l) => l.id)));
    if (!subjects.length) throw new BadRequestException('Nobody in the chosen groups to check up on.');
    const dealt = deal(subjects, leaders);

    const roundId = randomUUID();
    const latest = await this.latest();
    await this.prisma.$transaction([
      ...(latest?.status === CheckUpRoundStatus.DRAFT ? [this.prisma.checkUpRound.delete({ where: { id: latest.id } })] : []),
      this.prisma.checkUpRound.create({
        data: {
          id: roundId,
          tenantId: this.tenantId,
          month: input.month,
          groups: [...new Set(input.groups)],
          visitorDays: input.visitorDays,
          createdById: actor.profileId ?? actor.userId,
        },
      }),
      this.prisma.checkUpAssignment.createMany({
        data: dealt.map((d) => ({
          id: randomUUID(),
          roundId,
          subjectKind: d.subject.kind,
          subjectId: d.subject.id,
          category: d.subject.category,
          gender: d.subject.gender,
          leaderId: d.leaderId,
        })),
      }),
    ]);
    this.logger.log(`Check-up round ${roundId} (${input.month}): ${dealt.length} people among ${leaders.length} leaders, by ${actor.email}`);
    return this.adminView();
  }

  /**
   * Move one person to another leader (same gender) or back to unassigned.
   * In an approved round the new leader is emailed about them straight away.
   */
  async setLeader(assignmentId: string, leaderId: string | null) {
    const row = await this.prisma.checkUpAssignment.findFirst({
      where: { id: assignmentId, Round: { tenantId: this.tenantId } },
      include: { Round: true },
    });
    if (!row) throw new NotFoundException('That assignment could not be found');
    if (row.leaderId === leaderId) return this.adminView();

    let leader: PoolLeader | undefined;
    if (leaderId) {
      leader = (await this.pool.leaders()).find((l) => l.id === leaderId);
      if (!leader) throw new BadRequestException('That person is not a leader');
      if (row.gender && leader.gender !== row.gender) {
        throw new BadRequestException(
          leader.gender
            ? `${leader.name} cannot check up on a ${row.gender === 'MALE' ? 'brother' : 'sister'}: pick a ${row.gender === 'MALE' ? 'male' : 'female'} leader.`
            : `${leader.name} has no gender on record, so cannot be matched. Add it on their profile first.`,
        );
      }
    }

    const approved = row.Round.status === CheckUpRoundStatus.APPROVED;
    await this.prisma.checkUpAssignment.update({ where: { id: row.id }, data: { leaderId, notifiedAt: null } });
    if (approved && leader) await this.notify(leader, [row], row.Round.month, true);
    return this.adminView();
  }

  /** Take someone out of the round altogether. */
  async remove(assignmentId: string) {
    const { count } = await this.prisma.checkUpAssignment.deleteMany({ where: { id: assignmentId, Round: { tenantId: this.tenantId } } });
    if (!count) throw new NotFoundException('That assignment could not be found');
    return this.adminView();
  }

  /** Approve the draft: it comes into force and every leader in it is emailed their list. */
  async approve(actor: AuthUser) {
    const round = await this.draftOrThrow();
    const rows = await this.prisma.checkUpAssignment.findMany({ where: { roundId: round.id, leaderId: { not: null } } });
    if (!rows.length) throw new BadRequestException('Nobody has a leader yet. Assign some people before approving.');
    await this.prisma.checkUpRound.update({
      where: { id: round.id },
      data: { status: CheckUpRoundStatus.APPROVED, approvedAt: new Date(), approvedById: actor.profileId ?? actor.userId },
    });

    const leaders = new Map((await this.pool.leaders()).map((l) => [l.id, l]));
    const byLeader = new Map<string, CheckUpAssignment[]>();
    for (const r of rows) byLeader.set(r.leaderId!, [...(byLeader.get(r.leaderId!) ?? []), r]);
    // Emails go out after the response; a slow mail provider must not hold up the admin.
    void this.notifyAll(
      round.month,
      [...byLeader].flatMap(([id, list]) => (leaders.has(id) ? [{ leader: leaders.get(id)!, rows: list }] : [])),
    ).catch((err) => this.logger.error(`Check-up emails for round ${round.id} failed: ${(err as Error).message}`));

    return { ...(await this.adminView()), emailing: byLeader.size };
  }

  /** Throw the draft away; the round in force (if any) carries on. */
  async discard() {
    const round = await this.draftOrThrow();
    await this.prisma.checkUpRound.delete({ where: { id: round.id } });
    return this.adminView();
  }

  // ── Leaders ───────────────────────────────────────────────────────────────

  /** The people the caller is checking up on in the round in force, with the feedback they have sent on each. */
  async mine(actor: AuthUser) {
    if (!actor.memberId) throw new ForbiddenException('No member profile is linked to this account');
    const round = await this.latest(CheckUpRoundStatus.APPROVED);
    if (!round) return { round: null, items: [] };
    const rows = await this.prisma.checkUpAssignment.findMany({
      where: { roundId: round.id, leaderId: actor.memberId },
      orderBy: { createdAt: 'asc' },
    });
    const items = await this.view(round, rows, []);
    return { round: this.roundSummary(round), items: items.map(({ leader: _leader, ...rest }) => rest) };
  }

  /** Whether the caller should see My Check-ups: a leader by role, one added by name, or someone with people to check up on. */
  async eligible(actor: AuthUser): Promise<{ leader: boolean }> {
    if (isLeader(actor)) return { leader: true };
    if (!actor.memberId) return { leader: false };
    const added = await this.prisma.checkUpLeader.findUnique({ where: { memberId: actor.memberId }, select: { memberId: true } });
    if (added) return { leader: true };
    const round = await this.latest(CheckUpRoundStatus.APPROVED);
    const assigned = round ? await this.prisma.checkUpAssignment.count({ where: { roundId: round.id, leaderId: actor.memberId } }) : 0;
    return { leader: assigned > 0 };
  }

  /**
   * Feedback on someone the caller was given in the round in force. It is an
   * ordinary check-in, so a leader added by name (with no role) can send it,
   * but only about their own people.
   */
  async sendFeedback(actor: AuthUser, input: CreateCheckIn) {
    const round = actor.memberId ? await this.latest(CheckUpRoundStatus.APPROVED) : null;
    // A first-timer on the list who has since become a member may come back as the member.
    const visitorIds =
      input.subjectKind === 'MEMBER'
        ? (await this.prisma.visitor.findMany({ where: { convertedToMemberId: input.subjectId }, select: { id: true } })).map((v) => v.id)
        : [];
    const mine = round
      ? await this.prisma.checkUpAssignment.findFirst({
          where: {
            roundId: round.id,
            leaderId: actor.memberId,
            OR: [
              { subjectKind: input.subjectKind, subjectId: input.subjectId },
              ...(visitorIds.length ? [{ subjectKind: 'VISITOR', subjectId: { in: visitorIds } }] : []),
            ],
          },
          select: { id: true },
        })
      : null;
    if (!mine) throw new ForbiddenException('This person is not on your check-up list.');
    return this.checkIns.create(actor, input, { assigned: true });
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  /** The newest round; with APPROVED, the one in force: the latest month, then the latest approved for it. */
  private latest(status?: CheckUpRoundStatus) {
    return this.prisma.checkUpRound.findFirst({
      where: { tenantId: this.tenantId, ...(status ? { status } : {}) },
      orderBy: status === CheckUpRoundStatus.APPROVED ? [{ month: 'desc' }, { createdAt: 'desc' }] : { createdAt: 'desc' },
    });
  }

  private async draftOrThrow() {
    const round = await this.latest();
    if (!round || round.status !== CheckUpRoundStatus.DRAFT) throw new ConflictException('There is no draft to work on. Shuffle a new round first.');
    return round;
  }

  private roundSummary(r: CheckUpRound) {
    return {
      id: r.id,
      status: r.status,
      month: r.month,
      groups: r.groups as Category[],
      visitorDays: r.visitorDays,
      createdAt: r.createdAt.toISOString(),
      approvedAt: r.approvedAt?.toISOString() ?? null,
    };
  }

  private async view(round: CheckUpRound, rows: CheckUpAssignment[], leaders: PoolLeader[]): Promise<CheckUpAssignmentView[]> {
    const byId = new Map(leaders.map((l) => [l.id, l]));
    // Leaders not in the list given (one who has since lost their role, or the
    // caller on their own page, where no list is passed) are looked up by id.
    const missing = [...new Set(rows.map((r) => r.leaderId).filter((id): id is string => !!id && !byId.has(id)))];
    const others = missing.length
      ? await this.prisma.member.findMany({ where: { id: { in: missing } }, select: { id: true, profileId: true, firstName: true, lastName: true, photoUrl: true } })
      : [];
    const leaderOf = new Map<string, { id: string; profileId: string; name: string; photoUrl: string | null; gender: string | null }>([
      ...leaders.map((l) => [l.id, l] as const),
      ...others.map((m) => [m.id, { id: m.id, profileId: m.profileId, name: `${m.firstName} ${m.lastName}`.trim(), photoUrl: m.photoUrl, gender: null }] as const),
    ]);

    const [people, feedback] = await Promise.all([
      this.people.describe(rows.map((r) => ({ kind: r.subjectKind, id: r.subjectId }))),
      this.feedback(round, rows, leaderOf),
    ]);

    return rows.map((r) => {
      const l = r.leaderId ? leaderOf.get(r.leaderId) : undefined;
      return {
        id: r.id,
        category: r.category,
        gender: r.gender,
        notifiedAt: r.notifiedAt?.toISOString() ?? null,
        subject: { kind: r.subjectKind, id: r.subjectId },
        person: people.get(`${r.subjectKind}:${r.subjectId}`) ?? null,
        leader: l ? { id: l.id, name: l.name, photoUrl: l.photoUrl, gender: l.gender } : null,
        feedback: feedback.get(r.id) ?? NO_FEEDBACK,
      };
    });
  }

  /**
   * Each assigned leader's check-ins on their person during the round's month
   * (once it is approved). A first-timer who has since become a member is checked in on as
   * the member, so both ids count.
   */
  private async feedback(
    round: CheckUpRound,
    rows: CheckUpAssignment[],
    leaderOf: Map<string, { profileId: string }>,
  ): Promise<Map<string, CheckUpFeedback>> {
    const out = new Map<string, CheckUpFeedback>();
    if (!round.approvedAt || !rows.length) return out;

    const visitorIds = rows.filter((r) => r.subjectKind === 'VISITOR').map((r) => r.subjectId);
    const converted = visitorIds.length
      ? await this.prisma.visitor.findMany({ where: { id: { in: visitorIds }, convertedToMemberId: { not: null } }, select: { id: true, convertedToMemberId: true } })
      : [];
    const memberOf = new Map(converted.map((v) => [v.id, v.convertedToMemberId!]));
    const authorIds = [...new Set(rows.flatMap((r) => (r.leaderId && leaderOf.get(r.leaderId) ? [leaderOf.get(r.leaderId)!.profileId] : [])))];
    if (!authorIds.length) return out;

    const checkIns = await this.prisma.careCheckIn.findMany({
      where: {
        tenantId: this.tenantId,
        contactedAt: { gte: monthRange(round.month).start, lt: monthRange(round.month).end },
        authorId: { in: authorIds },
        subjectId: { in: [...rows.map((r) => r.subjectId), ...memberOf.values()] },
      },
      orderBy: [{ contactedAt: 'desc' }, { id: 'desc' }],
      select: { authorId: true, subjectId: true, contactedAt: true, mood: true, note: true, needsFollowUp: true },
    });

    for (const r of rows) {
      const author = r.leaderId ? leaderOf.get(r.leaderId)?.profileId : undefined;
      if (!author) continue;
      const ids = new Set([r.subjectId, memberOf.get(r.subjectId)].filter(Boolean));
      const mine = checkIns.filter((c) => c.authorId === author && ids.has(c.subjectId));
      if (!mine.length) continue;
      out.set(r.id, {
        count: mine.length,
        lastAt: mine[0].contactedAt.toISOString(),
        lastMood: mine[0].mood,
        lastNote: mine[0].note,
        needsFollowUp: mine[0].needsFollowUp,
      });
    }
    return out;
  }

  /** One email per leader, paced for the mail provider's rate limit. */
  private async notifyAll(month: string, batches: { leader: PoolLeader; rows: CheckUpAssignment[] }[]) {
    const BATCH = 8;
    for (let i = 0; i < batches.length; i += BATCH) {
      await Promise.all(batches.slice(i, i + BATCH).map((b) => this.notify(b.leader, b.rows, month, false)));
      // Resend allows 10 req/s; same pacing as the other bulk senders.
      if (i + BATCH < batches.length) await new Promise((r) => setTimeout(r, 1_100));
    }
  }

  private async notify(leader: PoolLeader, rows: CheckUpAssignment[], month: string, addition: boolean) {
    if (!leader.email) {
      this.logger.warn(`Check-up leader ${leader.id} has no email; not notified`);
      return;
    }
    const people = await this.people.describe(rows.map((r) => ({ kind: r.subjectKind, id: r.subjectId })));
    const lines: CheckUpPersonLine[] = rows
      .map((r) => {
        const p = people.get(`${r.subjectKind}:${r.subjectId}`);
        return { name: p?.name ?? 'Unknown', group: GROUP_LABEL[r.category] ?? r.category, phone: p?.phone ?? null };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    try {
      await this.mail.dispatch(buildCheckUpAssignedEmail({ to: leader.email, firstName: leader.firstName, people: lines, month: monthLabel(month), appUrl: this.appUrl, addition }));
      await this.prisma.checkUpAssignment.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { notifiedAt: new Date() } });
    } catch (err) {
      this.logger.warn(`Check-up email to leader ${leader.id} failed: ${(err as Error).message}`);
    }
  }
}

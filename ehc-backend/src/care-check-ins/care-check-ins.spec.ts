import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { AuthUser } from '../auth/types/auth-user';
import { meetsRole } from '../auth/guards/roles.guard';
import { createCheckInSchema } from './care-check-ins.schema';
import { CareCheckInsService } from './care-check-ins.service';
import { CHECK_IN_ROLES, isLeader, threadBody } from './care-check-ins.util';

const actor = (roles: Role[], profileId: string | null = 'p-leader'): AuthUser =>
  ({ userId: 'u', email: 'e', role: roles[0], effectiveRoles: roles, unitLeadOf: [], hodOf: [], headUsher: false, profileId, memberId: 'm', tenantId: 't' }) as AuthUser;

describe('who may log check-ins', () => {
  it.each([Role.UNIT_LEAD, Role.HOD, Role.HEAD_USHER, Role.FINANCE_HEAD, Role.FIRST_TIMER_CONTACT, Role.MARRIAGE_MINISTRY, Role.ADMIN, Role.ADMIN_HEAD, Role.PASTOR, Role.SUPER_ADMIN])(
    '%s passes the route gate and the service check',
    (role) => {
      expect(CHECK_IN_ROLES.some((needed) => meetsRole([Role.MEMBER, role], needed))).toBe(true);
      expect(isLeader({ effectiveRoles: [Role.MEMBER, role] })).toBe(true);
    },
  );

  it.each([[[Role.MEMBER]], [[Role.VISITOR]], [[]]])('%j is turned away', (roles) => {
    expect(CHECK_IN_ROLES.some((needed) => meetsRole(roles, needed))).toBe(false);
    expect(isLeader({ effectiveRoles: roles })).toBe(false);
  });
});

describe('the check-in on the Follow Up thread', () => {
  it('reads as a heading, the topics, the note and the flag', () => {
    expect(threadBody({ channel: 'CALL', mood: 'STRUGGLING', topics: ['PRAYER', 'WORK'], note: ' Lost his job. ', needsFollowUp: true })).toBe(
      '🩺 Check-in · 📞 Phone call · Struggling\nTalked about: Prayer, Work & finances\nLost his job.\n⚑ Needs a follow-up',
    );
  });

  it('leaves out what was not given', () => {
    expect(threadBody({ channel: 'VISIT', mood: 'GOOD', topics: [], note: 'All well', needsFollowUp: false })).toBe(
      '🩺 Check-in · 🏠 Home visit · Doing well\nAll well',
    );
  });
});

describe('createCheckInSchema', () => {
  const base = { subjectKind: 'MEMBER', subjectId: 'm1', channel: 'CALL', mood: 'OKAY', note: 'We talked' };
  it('accepts a minimal check-in', () => expect(createCheckInSchema.safeParse(base).success).toBe(true));
  it('rejects an unknown topic', () => expect(createCheckInSchema.safeParse({ ...base, topics: ['GOSSIP'] }).success).toBe(false));
  it('rejects a conversation in the future', () => {
    const later = new Date(Date.now() + 86_400_000).toISOString();
    expect(createCheckInSchema.safeParse({ ...base, contactedAt: later }).success).toBe(false);
  });
  it('rejects an empty note', () => expect(createCheckInSchema.safeParse({ ...base, note: '  ' }).success).toBe(false));
});

describe('CareCheckInsService.create', () => {
  const input = createCheckInSchema.parse({ subjectKind: 'VISITOR', subjectId: 'v1', channel: 'WHATSAPP', mood: 'GOOD', topics: ['PRAYER', 'PRAYER'], note: 'Hello' });

  function setup(person: object | null = { kind: 'MEMBER', id: 'm9', name: 'Ada Obi' }) {
    const created: Record<string, any> = {};
    const prisma: any = {
      visitor: { findFirst: jest.fn().mockResolvedValue({ convertedToMemberId: 'm9' }) },
      careCheckIn: { create: jest.fn((a) => ((created.checkIn = a.data), { ...a.data, createdAt: new Date() })) },
      followUpNote: { create: jest.fn((a) => ((created.note = a.data), a.data)) },
      member: { findMany: jest.fn().mockResolvedValue([{ profileId: 'p-leader', firstName: 'Tolu', lastName: 'Ade', photoUrl: null }]) },
      $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
    };
    const people: any = { one: jest.fn().mockResolvedValue(person), describe: jest.fn().mockResolvedValue(new Map()) };
    const config: any = { get: () => 't' };
    return { service: new CareCheckInsService(prisma, people, config), created };
  }

  it('logs against the member a first-timer became, posts it on their thread, and names the logger', async () => {
    const { service, created } = setup();
    const view = await service.create(actor([Role.MEMBER, Role.UNIT_LEAD]), input);
    expect(created.checkIn).toMatchObject({ subjectKind: 'MEMBER', subjectId: 'm9', authorId: 'p-leader', topics: ['PRAYER'] });
    expect(created.note).toMatchObject({ id: `checkin-${created.checkIn.id}`, subjectKind: 'MEMBER', subjectId: 'm9', authorId: 'p-leader' });
    expect(created.note.body).toContain('Hello');
    expect(view.author.name).toBe('Tolu Ade');
  });

  it('refuses a plain member', async () => {
    const { service } = setup();
    await expect(service.create(actor([Role.MEMBER]), input)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses someone who is not in the church records', async () => {
    const { service } = setup(null);
    await expect(service.create(actor([Role.PASTOR]), input)).rejects.toBeInstanceOf(NotFoundException);
  });
});

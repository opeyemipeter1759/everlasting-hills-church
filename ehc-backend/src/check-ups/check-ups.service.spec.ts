import { BadRequestException, ConflictException } from '@nestjs/common';
import { CheckUpRoundStatus } from '@prisma/client';
import { CheckUpsService } from './check-ups.service';

const config = { get: (key: string) => (key === 'FRONTEND_URL' ? 'https://app.test' : 'tenant') };
const admin = { profileId: 'p-admin', userId: 'u-admin', email: 'admin@test' } as never;

const leader = (id: string, gender: 'MALE' | 'FEMALE' | null, email: string | null = `${id}@test`) => ({
  id, profileId: `p-${id}`, name: id.toUpperCase(), firstName: id, email, phone: null, photoUrl: null, gender,
});
const LEADERS = [leader('bro', 'MALE'), leader('sis', 'FEMALE'), leader('sis2', 'FEMALE', null)];

const round = (status: CheckUpRoundStatus) => ({
  id: 'r1', tenantId: 'tenant', status, groups: ['MEMBER'], visitorDays: 90, createdById: 'p-admin',
  createdAt: new Date('2026-12-01'), approvedById: null, approvedAt: status === 'APPROVED' ? new Date('2026-12-02') : null,
});
const assignment = (id: string, gender: string | null, leaderId: string | null) => ({
  id, roundId: 'r1', subjectKind: 'MEMBER', subjectId: `m-${id}`, category: 'MEMBER', gender, leaderId, notifiedAt: null, createdAt: new Date(),
});

function build(r = round(CheckUpRoundStatus.DRAFT), rows = [assignment('a1', 'FEMALE', 'sis')]) {
  const prisma = {
    checkUpRound: {
      findFirst: jest.fn().mockResolvedValue(r),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockReturnValue('delete-round'),
      create: jest.fn().mockReturnValue('create-round'),
    },
    checkUpAssignment: {
      findFirst: jest.fn().mockImplementation(({ where }) => Promise.resolve(rows.find((a) => a.id === where.id) ? { ...rows.find((a) => a.id === where.id), Round: r } : null)),
      findMany: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve(rows.filter((a) => (where.leaderId?.not === null ? a.leaderId !== null : true)))),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      createMany: jest.fn().mockReturnValue('create-assignments'),
      count: jest.fn().mockResolvedValue(0),
    },
    member: { findMany: jest.fn().mockResolvedValue([]) },
    visitor: { findMany: jest.fn().mockResolvedValue([]) },
    careCheckIn: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const pool = { leaders: jest.fn().mockResolvedValue(LEADERS), subjects: jest.fn().mockResolvedValue([]) };
  const people = { describe: jest.fn().mockResolvedValue(new Map()) };
  const mail = { dispatch: jest.fn().mockResolvedValue(undefined) };
  const svc = new CheckUpsService(prisma as never, pool as never, people as never, mail as never, config as never);
  return { svc, prisma, pool, mail };
}

describe('CheckUpsService.setLeader', () => {
  it('refuses a leader of the other gender', async () => {
    const { svc, prisma } = build();
    await expect(svc.setLeader('a1', 'bro')).rejects.toThrow(BadRequestException);
    expect(prisma.checkUpAssignment.update).not.toHaveBeenCalled();
  });

  it('refuses someone who is not a leader', async () => {
    const { svc } = build();
    await expect(svc.setLeader('a1', 'random-member')).rejects.toThrow('not a leader');
  });

  it('moves a person to another leader of their gender without emailing while still a draft', async () => {
    const { svc, prisma, mail } = build();
    await svc.setLeader('a1', 'sis2');
    expect(prisma.checkUpAssignment.update).toHaveBeenCalledWith({ where: { id: 'a1' }, data: { leaderId: 'sis2', notifiedAt: null } });
    expect(mail.dispatch).not.toHaveBeenCalled();
  });

  it('emails the new leader straight away once the round is approved', async () => {
    const { svc, mail } = build(round(CheckUpRoundStatus.APPROVED), [assignment('a1', 'MALE', null)]);
    await svc.setLeader('a1', 'bro');
    expect(mail.dispatch).toHaveBeenCalledTimes(1);
    expect(mail.dispatch.mock.calls[0][0]).toMatchObject({ to: 'bro@test', tag: 'check-up-assigned' });
  });
});

describe('CheckUpsService.approve', () => {
  it('approves the draft and emails each leader once, with all their people', async () => {
    const rows = [assignment('a1', 'FEMALE', 'sis'), assignment('a2', 'FEMALE', 'sis'), assignment('a3', 'MALE', 'bro'), assignment('a4', null, null)];
    const { svc, prisma, mail } = build(round(CheckUpRoundStatus.DRAFT), rows);
    const res = await svc.approve(admin);
    await new Promise((r) => setImmediate(r));
    expect(prisma.checkUpRound.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'APPROVED' }) }));
    expect(res.emailing).toBe(2);
    expect(mail.dispatch.mock.calls.map((c) => c[0].to).sort()).toEqual(['bro@test', 'sis@test']);
  });

  it('will not approve a round that is already approved', async () => {
    const { svc } = build(round(CheckUpRoundStatus.APPROVED));
    await expect(svc.approve(admin)).rejects.toThrow(ConflictException);
  });
});

describe('CheckUpsService.generate', () => {
  it('refuses when no leader has a gender on record', async () => {
    const { svc, pool } = build();
    pool.leaders.mockResolvedValue([leader('x', null)]);
    await expect(svc.generate(admin, { groups: ['MEMBER'], visitorDays: 90, excludeLeaderIds: [] })).rejects.toThrow(BadRequestException);
  });

  it('replaces a draft under review rather than stacking a second one', async () => {
    const { svc, prisma, pool } = build();
    pool.subjects.mockResolvedValue([{ kind: 'MEMBER', id: 'm1', category: 'MEMBER', gender: 'MALE' }]);
    await svc.generate(admin, { groups: ['MEMBER'], visitorDays: 90, excludeLeaderIds: [] });
    expect(prisma.$transaction.mock.calls[0][0]).toEqual(['delete-round', 'create-round', 'create-assignments']);
    expect(prisma.checkUpAssignment.createMany.mock.calls[0][0].data[0]).toMatchObject({ subjectId: 'm1', leaderId: 'bro' });
  });
});

describe('checkUpsWorkbook', () => {
  it('writes a sheet of people and a sheet per leader', () => {
    const XLSX = require('xlsx') as typeof import('xlsx');
    const { checkUpsWorkbook } = jest.requireActual('./check-ups-export') as typeof import('./check-ups-export');
    const person = (name: string) => ({ kind: 'MEMBER', id: name, name, photoUrl: null, phone: '080', email: null, groups: ['Choir'], label: 'Member', lastCheckInAt: null, checkInCount: 0 }) as never;
    const buf = checkUpsWorkbook([
      { id: 'a', category: 'WORKER', gender: 'FEMALE', notifiedAt: null, subject: { kind: 'MEMBER', id: 'x' }, person: person('Ada'), leader: { id: 'l', name: 'Sis Bola', photoUrl: null, gender: 'FEMALE' },
        feedback: { count: 2, lastAt: '2026-12-10T10:00:00Z', lastMood: 'GOOD', lastNote: '=cmd', needsFollowUp: false } },
      { id: 'b', category: 'VISITOR', gender: null, notifiedAt: null, subject: { kind: 'VISITOR', id: 'y' }, person: person('Tobi'), leader: null,
        feedback: { count: 0, lastAt: null, lastMood: null, lastNote: null, needsFollowUp: false } },
    ]);
    const wb = XLSX.read(buf, { type: 'buffer' });
    expect(wb.SheetNames).toEqual(['Check-ups', 'By leader']);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Check-ups']);
    expect(rows[0]).toMatchObject({ Leader: 'Sis Bola', Person: 'Ada', Group: 'Worker', Feedback: 'Sent', 'How they are': 'Doing well', 'Latest note': '=cmd' });
    expect(wb.Sheets['Check-ups'].M2.f).toBeUndefined();
    expect(rows[1]).toMatchObject({ Leader: 'Not assigned', Gender: 'Not on record', Feedback: 'Waiting' });
    expect(XLSX.utils.sheet_to_json(wb.Sheets['By leader'])).toEqual([{ Leader: 'Sis Bola', People: 1, 'Feedback sent': 1, Waiting: 0 }]);
  });
});

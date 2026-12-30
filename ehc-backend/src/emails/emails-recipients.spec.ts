import { EmailsRecipientsService } from './emails-recipients.service';

function service(visitors: object[], members: object[]) {
  const prisma = {
    visitor: { findMany: jest.fn().mockResolvedValue(visitors) },
    member: { findMany: jest.fn().mockResolvedValue(members) },
  };
  const unit = { findMany: jest.fn().mockResolvedValue([{ name: 'Choir' }, { name: 'Media' }]) };
  const config = { get: () => 'tenant-1' };
  return { svc: new EmailsRecipientsService({ ...prisma, unit } as never, config as never), prisma };
}

describe('EmailsRecipientsService — first-timers audience', () => {
  it('emails first-timers not yet members, once per address, skipping member emails', async () => {
    const { svc, prisma } = service(
      [
        { id: 'v1', email: 'ada@x.com', firstName: 'Ada', lastName: 'Obi' },
        { id: 'v2', email: 'ADA@x.com ', firstName: 'Ada', lastName: 'Obi' },
        { id: 'v3', email: 'tolu@x.com', firstName: 'Tolu', lastName: 'Ade' },
      ],
      [{ email: 'Tolu@x.com' }],
    );

    const rows = await svc.resolve({ mode: 'FIRST_TIMERS' });

    expect(rows).toEqual([{ id: 'v1', email: 'ada@x.com', firstName: 'Ada', name: 'Ada Obi' }]);
    expect(prisma.visitor.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenantId: 'tenant-1', convertedAt: null, archivedAt: null }) }),
    );
  });

  it('labels the send', async () => {
    const { svc } = service([], []);
    await expect(svc.describe({ mode: 'FIRST_TIMERS' })).resolves.toBe('First-timers (not yet members)');
  });
});

describe('EmailsRecipientsService — combined groups', () => {
  const ada = { id: 'm1', email: 'ada@x.com', firstName: 'Ada', lastName: 'Obi' };

  it('matches any chosen role, unit (with its current lead) or person in one query', async () => {
    const { svc, prisma } = service([], [ada]);

    const rows = await svc.resolve({
      mode: 'GROUPS',
      roles: ['LEADERS', 'PASTOR'],
      unitIds: ['u1', 'u2'],
      memberIds: ['m9'],
    });

    expect(rows).toHaveLength(1);
    expect(prisma.member.findMany).toHaveBeenCalledTimes(1);
    const { where } = prisma.member.findMany.mock.calls[0][0];
    expect(where).toMatchObject({ tenantId: 'tenant-1', status: 'ACTIVE' });
    expect(where.OR).toEqual(
      expect.arrayContaining([
        { UnitMember: { some: { unitId: { in: ['u1', 'u2'] } } } },
        { Profile: { is: { UnitLeadOf: { some: { unitId: { in: ['u1', 'u2'] }, endedAt: null } } } } },
        { Profile: { is: { DepartmentHodOf: { some: { endedAt: null } } } } },
        { Profile: { is: { RoleGrantOf: { some: { role: 'PASTOR', endedAt: null } } } } },
        { id: { in: ['m9'] } },
      ]),
    );
    // Leaders must not widen to everyone on a unit roster, as WORKERS does.
    expect(where.OR).not.toContainEqual({ UnitMember: { some: {} } });
  });

  it('adds first-timers to the chosen members', async () => {
    const { svc } = service([{ id: 'v1', email: 'tolu@x.com', firstName: 'Tolu', lastName: 'Ade' }], [ada]);
    const rows = await svc.resolve({ mode: 'GROUPS', roles: ['LEADERS'], firstTimers: true });
    expect(rows.map((r) => r.id)).toEqual(['m1', 'v1']);
  });

  it('reaches nobody when no group is chosen', async () => {
    const { svc, prisma } = service([], [ada]);
    await expect(svc.resolve({ mode: 'GROUPS' })).resolves.toEqual([]);
    expect(prisma.member.findMany).not.toHaveBeenCalled();
  });

  it('names every group in the label', async () => {
    const { svc } = service([], []);
    await expect(
      svc.describe({ mode: 'GROUPS', roles: ['LEADERS', 'PASTOR'], unitIds: ['u1', 'u2'], firstTimers: true, memberIds: ['m9'] }),
    ).resolves.toBe('Leaders, Pastor, Choir, Media, First-timers, 1 person');
  });
});

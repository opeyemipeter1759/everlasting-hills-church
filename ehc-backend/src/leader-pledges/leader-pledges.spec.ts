import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { parseSchema } from '../common/zod-parse.util';
import { LeaderPledgesController } from './leader-pledges.controller';
import { monthParamSchema, saveMonthSchema, savePledgeSchema } from './leader-pledges.schema';
import { BUILDING_PLEDGE_TYPE, LeaderPledgesService, addMonths, lagosMonth } from './leader-pledges.service';

type Row = { id: string; tenantId: string; type: string; data: Record<string, unknown>; submittedAt: Date };

function setup() {
  const rows: Row[] = [];
  const prisma = {
    member: { findFirst: jest.fn(async () => ({ firstName: 'Ada', lastName: 'Obi' })) },
    formSubmission: {
      findFirst: jest.fn(async ({ where }: { where: { data: { equals: string } } }) =>
        rows.find((r) => r.data.profileId === where.data.equals) ?? null,
      ),
      findMany: jest.fn(async () => rows),
      create: jest.fn(async ({ data }: { data: Omit<Row, 'submittedAt'> }) => {
        const row = { ...data, submittedAt: new Date() };
        rows.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: { data: Record<string, unknown> } }) => {
        const row = rows.find((r) => r.id === where.id)!;
        row.data = data.data;
        return row;
      }),
    },
  };
  const service = new LeaderPledgesService(prisma as never, { get: () => 't1' } as never);
  return { service, rows };
}

const leader = (profileId: string) =>
  ({ profileId, email: `${profileId}@example.com`, role: Role.HOD, effectiveRoles: [Role.HOD] }) as never;
const DEC = new Date('2026-12-14T10:00:00Z');
const regular = { amount: 50_000, dayOfMonth: 5, note: null };

describe('leader building pledges', () => {
  it('reads months in Lagos, and counts months across a year', () => {
    expect(lagosMonth(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01');
    expect(addMonths('2026-12', 2)).toBe('2027-02');
    expect(addMonths('2026-12', 12)).toBe('2027-12');
  });

  it('saves one regular pledge per leader, with the day they pay, starting this month', async () => {
    const { service, rows } = setup();
    const first = await service.save(leader('p1'), regular, DEC);
    expect(first).toMatchObject({ name: 'Ada Obi', amount: 50_000, dayOfMonth: 5, startMonth: '2026-12', months: [] });
    expect(rows[0].type).toBe(BUILDING_PLEDGE_TYPE);

    const changed = await service.save(leader('p1'), { ...regular, amount: 60_000 }, new Date('2027-03-01T10:00:00Z'));
    expect(rows).toHaveLength(1);
    expect(changed).toMatchObject({ amount: 60_000, startMonth: '2026-12', createdAt: first.createdAt });
    expect(await service.mine(leader('p1'), DEC)).toMatchObject({ month: '2026-12', pledge: { amount: 60_000 } });
    expect(await service.mine(leader('p2'), DEC)).toEqual({ month: '2026-12', pledge: null });
  });

  it('lets a leader give more in a particular month without changing the regular pledge', async () => {
    const { service } = setup();
    await service.save(leader('p1'), regular, DEC);
    const feb = await service.setMonth(leader('p1'), '2027-02', { amount: 100_000, note: 'God has blessed me' }, DEC);
    expect(feb.amount).toBe(50_000);
    expect(feb.months).toEqual([{ month: '2027-02', amount: 100_000, note: 'God has blessed me', updatedAt: DEC.toISOString() }]);

    // Changing the regular pledge keeps February.
    expect((await service.save(leader('p1'), { ...regular, amount: 55_000 }, DEC)).months).toHaveLength(1);
    // And February can go back to the regular amount.
    expect((await service.clearMonth(leader('p1'), '2027-02', DEC)).months).toEqual([]);
  });

  it('only takes a month amount from this month to a year ahead, once there is a pledge', async () => {
    const { service } = setup();
    await expect(service.setMonth(leader('p1'), '2027-02', { amount: 1, note: null }, DEC)).rejects.toBeInstanceOf(NotFoundException);
    await service.save(leader('p1'), regular, DEC);
    await expect(service.setMonth(leader('p1'), '2026-11', { amount: 1, note: null }, DEC)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setMonth(leader('p1'), '2028-01', { amount: 1, note: null }, DEC)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setMonth(leader('p1'), '2027-12', { amount: 1, note: null }, DEC)).resolves.toBeDefined();
  });

  it('reads a pledge made before the day and months existed', async () => {
    const { service, rows } = setup();
    rows.push({
      id: 'old', tenantId: 't1', type: BUILDING_PLEDGE_TYPE, submittedAt: new Date('2026-12-13T09:00:00Z'),
      data: { profileId: 'p1', name: 'Ada Obi', email: 'p1@example.com', role: 'HOD', amount: 40_000, note: null, completeBy: '2027-06-30', createdAt: '2026-12-13T09:00:00.000Z', updatedAt: '2026-12-13T09:00:00.000Z' },
    });
    expect((await service.mine(leader('p1'), DEC)).pledge).toMatchObject({ amount: 40_000, dayOfMonth: null, startMonth: '2026-12', months: [] });
  });

  it('lists everyone, largest regular pledge first', async () => {
    const { service } = setup();
    await service.save(leader('p1'), { ...regular, amount: 100_000 }, DEC);
    await service.save(leader('p2'), { ...regular, amount: 300_000 }, DEC);
    const out = await service.list(DEC);
    expect(out.month).toBe('2026-12');
    expect(out.pledges.map((p) => p.amount)).toEqual([300_000, 100_000]);
  });

  it('needs a profile', async () => {
    const { service } = setup();
    await expect(service.mine({ profileId: null } as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('checks the amount, the day and the month', () => {
    expect(parseSchema(savePledgeSchema, { amount: '50000', dayOfMonth: '5', note: ' ' })).toEqual({ amount: 50_000, dayOfMonth: 5, note: null });
    for (const bad of [{ amount: 0 }, { amount: 10.5 }, { dayOfMonth: 0 }, { dayOfMonth: 32 }, { dayOfMonth: undefined }]) {
      expect(() => parseSchema(savePledgeSchema, { amount: 50_000, dayOfMonth: 5, ...bad })).toThrow();
    }
    expect(parseSchema(saveMonthSchema, { amount: '100000' })).toEqual({ amount: 100_000, note: null });
    expect(() => parseSchema(monthParamSchema, { month: '2027-13' })).toThrow();
    expect(parseSchema(monthParamSchema, { month: '2027-02' })).toEqual({ month: '2027-02' });
  });

  it('lets leaders pledge, and only the Super Admin see the list', () => {
    const rolesOf = (target: object) => Reflect.getMetadata(ROLES_KEY, target) as Role[];
    expect(rolesOf(LeaderPledgesController)).toContain(Role.UNIT_LEAD);
    expect(rolesOf(LeaderPledgesController)).not.toContain(Role.MEMBER);
    expect(rolesOf(LeaderPledgesController.prototype.list)).toEqual([Role.SUPER_ADMIN]);
  });
});

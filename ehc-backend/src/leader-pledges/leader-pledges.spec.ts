import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { parseSchema } from '../common/zod-parse.util';
import { LeaderPledgesController } from './leader-pledges.controller';
import { savePledgeSchema } from './leader-pledges.schema';
import { BUILDING_PLEDGE_TYPE, LeaderPledgesService } from './leader-pledges.service';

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
  return { service, prisma, rows };
}

const leader = (profileId: string, email = `${profileId}@example.com`) =>
  ({ profileId, email, role: Role.HOD, effectiveRoles: [Role.HOD] }) as never;

describe('leader building pledges', () => {
  it('saves one pledge per leader, and saving again changes it', async () => {
    const { service, rows, prisma } = setup();
    const first = await service.save(leader('p1'), { amount: 500_000, note: 'By June', completeBy: '2027-06-30' });
    expect(first).toMatchObject({ name: 'Ada Obi', amount: 500_000, note: 'By June', role: 'HOD' });
    expect(rows[0].type).toBe(BUILDING_PLEDGE_TYPE);

    const changed = await service.save(leader('p1'), { amount: 750_000, note: null, completeBy: null });
    expect(rows).toHaveLength(1);
    expect(prisma.formSubmission.update).toHaveBeenCalled();
    expect(changed).toMatchObject({ amount: 750_000, note: null, createdAt: first.createdAt });
    expect(await service.mine(leader('p1'))).toMatchObject({ amount: 750_000 });
    expect(await service.mine(leader('p2'))).toBeNull();
  });

  it('lists everyone, largest first, with the total', async () => {
    const { service } = setup();
    await service.save(leader('p1'), { amount: 100_000, note: null, completeBy: null });
    await service.save(leader('p2'), { amount: 300_000, note: null, completeBy: null });
    const out = await service.list();
    expect(out.totals).toEqual({ pledges: 2, amount: 400_000 });
    expect(out.pledges.map((p) => p.amount)).toEqual([300_000, 100_000]);
  });

  it('needs a profile', async () => {
    const { service } = setup();
    await expect(service.mine({ profileId: null } as never)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('checks the amount, and treats an empty note or date as none', () => {
    expect(parseSchema(savePledgeSchema, { amount: '250000', note: '  ', completeBy: '' })).toEqual({
      amount: 250_000,
      note: null,
      completeBy: null,
    });
    expect(() => parseSchema(savePledgeSchema, { amount: 0 })).toThrow();
    expect(() => parseSchema(savePledgeSchema, { amount: 10.5 })).toThrow();
    expect(() => parseSchema(savePledgeSchema, { amount: 1000, completeBy: '30/06/2027' })).toThrow();
  });

  it('lets leaders pledge, and only the Super Admin see the list', () => {
    const rolesOf = (target: object) => Reflect.getMetadata(ROLES_KEY, target) as Role[];
    expect(rolesOf(LeaderPledgesController)).toContain(Role.UNIT_LEAD);
    expect(rolesOf(LeaderPledgesController)).not.toContain(Role.MEMBER);
    expect(rolesOf(LeaderPledgesController.prototype.list)).toEqual([Role.SUPER_ADMIN]);
  });
});

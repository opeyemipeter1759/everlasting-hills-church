import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { meetsRole } from '../auth/guards/roles.guard';
import { parseSchema } from '../common/zod-parse.util';
import { LeaderPledgesController } from './leader-pledges.controller';
import { campaignSchema, createPledgeSchema, manualPaymentSchema } from './leader-pledges.schema';
import { PledgeAdminService } from './pledge-admin.service';
import { LeaderPledgesService } from './leader-pledges.service';
import { PledgeAdminController } from './pledge-admin.controller';
import { PledgeEligibilityService } from './pledge-eligibility.service';
import { PledgePaymentsService } from './pledge-payments.service';
import { PledgeRemindersService } from './pledge-reminders.service';

const config = { get: (k: string) => ({ DEFAULT_TENANT_ID: 'church-a', FRONTEND_URL: 'https://church.test' })[k] };
const actor = (profileId: string | null, email = 'ada@example.com') => ({ profileId, email, role: Role.MEMBER, effectiveRoles: [Role.MEMBER] }) as never;
const storage = { put: jest.fn().mockResolvedValue('church-a/pl1/pay-1.pdf'), remove: jest.fn(), signRead: jest.fn().mockResolvedValue('https://signed.test') };
const terms = (effectiveFromMonth: string, monthlyAmountKobo: bigint) => ({ effectiveFromMonth, monthlyAmountKobo, dueDay: 5, status: 'ACTIVE' as const, createdAt: new Date('2026-12-01') });
const unique = () => Object.assign(new Error('unique'), { code: 'P2002' });

function eligibility(roles: Role[], settings: Role[] | null = null, named = false) {
  const prisma = {
    pledgeSettings: { findUnique: jest.fn().mockResolvedValue(settings ? { eligibleRoles: settings } : null) },
    pledgeLeader: { findUnique: jest.fn().mockResolvedValue(named ? { profileId: 'p1' } : null) },
  };
  const effective = { getEffectiveRoles: jest.fn().mockResolvedValue({ roles }) };
  return new PledgeEligibilityService(prisma as never, effective as never, config as never);
}

describe('who can pledge', () => {
  it('admits Pastor, Admin and Unit Lead by default, and refuses members and visitors', async () => {
    for (const r of [Role.PASTOR, Role.ADMIN_HEAD, Role.ADMIN, Role.UNIT_LEAD]) {
      expect(await eligibility([Role.MEMBER, r]).isEligible(actor('p1'))).toBe(true);
    }
    for (const r of [[Role.MEMBER], [Role.VISITOR], [Role.MEMBER, Role.HEAD_USHER]]) {
      await expect(eligibility(r).assertEligible(actor('p1'))).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(await eligibility([Role.MEMBER, Role.UNIT_LEAD]).isEligible(actor(null))).toBe(false);
  });

  it("follows the church's own setting", async () => {
    expect(await eligibility([Role.MEMBER, Role.HEAD_USHER], [Role.HEAD_USHER]).isEligible(actor('p1'))).toBe(true);
    expect(await eligibility([Role.MEMBER, Role.UNIT_LEAD], [Role.PASTOR]).isEligible(actor('p1'))).toBe(false);
  });

  it('shows a leader the totals of all leaders, and no one else by name', async () => {
    const pledges = jest.fn().mockResolvedValue({ _sum: { monthlyAmountKobo: 119_000_000n } });
    const payments = jest.fn().mockResolvedValue({ _sum: { amountKobo: null } });
    const prisma = {
      pledgeCampaign: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', title: 'Building Project', description: null, minPledgeKobo: 0n, startMonth: '2027-01', endMonth: null }) },
      leaderPledge: { findFirst: jest.fn().mockResolvedValue(null), aggregate: pledges },
      leaderPledgePayment: { aggregate: payments },
      leaderPledgePromptState: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new LeaderPledgesService(prisma as never, eligibility([Role.MEMBER], null, true), { available: () => [] } as never, config as never);
    expect(await service.me(actor('p1'))).toMatchObject({ pledge: null, together: { pledgedMonthlyKobo: 119_000_000, givenKobo: 0 } });
    expect(pledges).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 'church-a', campaignId: 'c1', status: 'ACTIVE' } }));
    expect(payments).toHaveBeenCalledWith(expect.objectContaining({ where: { tenantId: 'church-a', Pledge: { campaignId: 'c1' } } }));
  });

  it('admits someone an admin named as a leader, with no role or unit', async () => {
    expect(await eligibility([Role.MEMBER], null, true).isEligible(actor('p1'))).toBe(true);
    expect(await eligibility([Role.MEMBER], null, true).isEligible(actor(null))).toBe(false);
  });

  it('counts named leaders with the role holders, once each, and only adds real members of the church', async () => {
    const none = { findMany: jest.fn().mockResolvedValue([]) };
    const names: Record<string, string> = { p1: 'Zoe', p2: 'Ada' };
    const prisma = {
      pledgeSettings: { findUnique: jest.fn().mockResolvedValue(null) },
      roleGrant: { findMany: jest.fn().mockResolvedValue([{ userId: 'p1' }]) },
      unitLeadAssignment: none, departmentHead: none, departmentHod: none, headUsherAssignment: none,
      financeHeadAssignment: none, firstTimerContactAssignment: none, marriageMinistryAssignment: none,
      pledgeLeader: { findMany: jest.fn().mockResolvedValue([{ profileId: 'p1' }, { profileId: 'p2' }]), upsert: jest.fn() },
      member: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn(({ where }: { where: { profileId: { in: string[] } } }) =>
          Promise.resolve(where.profileId.in.map((id) => ({ profileId: id, firstName: names[id], lastName: null, email: null, phone: null })))),
      },
    };
    const effective = { getEffectiveRolesBatch: jest.fn().mockResolvedValue(new Map([['p1', { roles: [Role.PASTOR] }]])) };
    const service = new PledgeEligibilityService(prisma as never, effective as never, config as never);
    expect((await service.listEligible()).map((l) => l.name)).toEqual(['Ada', 'Zoe']);
    await expect(service.addLeader('stranger', actor('admin'))).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.pledgeLeader.upsert).not.toHaveBeenCalled();
  });

  it('tells a member they are not eligible and nothing else', async () => {
    const service = new LeaderPledgesService({} as never, eligibility([Role.MEMBER]), { available: () => [] } as never, config as never);
    expect(await service.me(actor('p1'))).toEqual({ eligible: false });
  });

  it('keeps the admin API to Pastor, Admin and Super Admin: Unit Leads and HODs are refused', () => {
    const needed = (Reflect.getMetadata(ROLES_KEY, PledgeAdminController) as Role[])[0];
    expect(needed).toBe(Role.ADMIN);
    for (const ok of [Role.ADMIN, Role.ADMIN_HEAD, Role.PASTOR, Role.SUPER_ADMIN]) expect(meetsRole([Role.MEMBER, ok], needed)).toBe(true);
    for (const no of [Role.UNIT_LEAD, Role.HOD, Role.HEAD_USHER, Role.FINANCE_HEAD]) expect(meetsRole([Role.MEMBER, no], needed)).toBe(false);
    expect(Reflect.getMetadata(ROLES_KEY, LeaderPledgesController)).toEqual([Role.MEMBER]);
  });
});

describe('making a pledge', () => {
  const campaign = { id: 'c1', tenantId: 'church-a', status: 'ACTIVE', startMonth: '2027-01', endMonth: null, minPledgeKobo: 1_000_000n, targetMonthlyKobo: 100_000_000n };
  function setup(existing: unknown = null) {
    const prisma = {
      pledgeCampaign: { findFirst: jest.fn().mockResolvedValue(campaign) },
      leaderPledge: { findFirst: jest.fn().mockResolvedValue(existing), create: jest.fn() },
      leaderPledgeRevision: { create: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    const service = new LeaderPledgesService(prisma as never, eligibility([Role.MEMBER, Role.UNIT_LEAD]), { available: () => [] } as never, config as never);
    return { service, prisma };
  }
  const now = new Date('2027-01-02T09:00:00Z');

  it('refuses less than the minimum pledge', async () => {
    const { service } = setup();
    await expect(service.create(actor('p1'), { campaignId: 'c1', monthlyAmount: 5000, dueDay: 5, note: null }, now)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns the pledge already made when the same one is sent twice', async () => {
    const pledge = { id: 'x', profileId: 'p1', campaignId: 'c1', monthlyAmountKobo: 5_000_000n, dueDay: 5, startMonth: '2027-01', status: 'ACTIVE', note: null, createdAt: now, Revisions: [], Payments: [] };
    const { service, prisma } = setup(pledge);
    const out = await service.create(actor('p1'), { campaignId: 'c1', monthlyAmount: 50_000, dueDay: 5, note: null }, now);
    expect(out).toMatchObject({ id: 'x', monthlyAmountKobo: 5_000_000 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('checks the form the same way the website does', () => {
    expect(parseSchema(createPledgeSchema, { campaignId: 'c1', monthlyAmount: '50000', dueDay: '31' })).toMatchObject({ monthlyAmount: 50_000, dueDay: 31, note: null });
    for (const bad of [{ monthlyAmount: 0 }, { monthlyAmount: 1.5 }, { dueDay: 0 }, { dueDay: 32 }, { startMonth: '2027-13' }]) {
      expect(() => parseSchema(createPledgeSchema, { campaignId: 'c1', monthlyAmount: 50_000, dueDay: 5, ...bad })).toThrow();
    }
    expect(() => parseSchema(manualPaymentSchema, { pledgeId: 'x', periodMonth: '2027-01', amount: 100, method: 'PAYSTACK', paidAt: '2027-01-05' })).toThrow();
  });
});

describe('payments', () => {
  const pledge = { id: 'pl1', tenantId: 'church-a' };
  const record = { reference: 'ehc-1', amount: 5_000_000, provider: 'flutterwave', verifiedAt: new Date('2027-01-05'), metadata: { pledgeId: 'pl1', periodMonth: '2027-01' } };

  it('writes a gateway payment once, however many times it is confirmed', async () => {
    const create = jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(unique());
    const prisma = { leaderPledge: { findFirst: jest.fn().mockResolvedValue(pledge) }, leaderPledgePayment: { create } };
    const service = new PledgePaymentsService(prisma as never, config as never, storage as never);
    await service.fromGateway(record as never);
    await service.fromGateway(record as never);
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0].data).toMatchObject({ reference: 'ehc-1', method: 'FLUTTERWAVE', periodMonth: '2027-01', amountKobo: 5_000_000n });
  });

  it("cannot reach another church's pledge", async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new PledgePaymentsService({ leaderPledge: { findFirst } } as never, config as never, storage as never);
    await expect(service.recordManual({ pledgeId: 'other', periodMonth: '2027-01', amount: 1, method: 'CASH', reference: null, paidAt: '2027-01-05', note: null }, actor('admin'))).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'other', tenantId: 'church-a' } });
  });

  it('will not remove an online payment', async () => {
    const prisma = { leaderPledgePayment: { findFirst: jest.fn().mockResolvedValue({ id: 'p', method: 'PAYSTACK' }), delete: jest.fn() } };
    await expect(new PledgePaymentsService(prisma as never, config as never, storage as never).remove('p')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.leaderPledgePayment.delete).not.toHaveBeenCalled();
  });
});

describe("a leader's own payments", () => {
  it('records a transfer on their own pledge, marked as theirs', async () => {
    const create = jest.fn().mockImplementation(({ data }) => Promise.resolve(data));
    const prisma = { leaderPledge: { findFirst: jest.fn().mockResolvedValue({ id: 'pl1' }) }, leaderPledgePayment: { create } };
    const service = new PledgePaymentsService(prisma as never, config as never, storage as never);
    const own = { id: 'pl1', startMonth: '2027-01', Revisions: [terms('2027-01', 15_000_000n)], Payments: [{ periodMonth: '2027-01', amountKobo: 15_000_000n }] };
    await service.recordOwn(own, { amount: 150_000, method: 'TRANSFER', reference: null, paidAt: '2027-02-05', note: null }, actor('leader'), new Date('2027-02-06T10:00:00Z'));
    // January is paid, so this counts towards February.
    expect(create.mock.calls[0][0].data).toMatchObject({ pledgeId: 'pl1', recordedById: 'leader', amountKobo: 15_000_000n, method: 'TRANSFER', periodMonth: '2027-02' });
  });

  it('refuses a date in the future', async () => {
    const service = new PledgePaymentsService({} as never, config as never, storage as never);
    await expect(
      service.recordOwn({ id: 'pl1', startMonth: '2027-01', Revisions: [], Payments: [] }, { amount: 1, method: 'CASH', reference: null, paidAt: '2027-01-09', note: null }, actor('leader'), new Date('2027-01-06T10:00:00Z')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('attaches a statement only to their own payment', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new PledgePaymentsService({ leaderPledgePayment: { findFirst } } as never, config as never, storage as never);
    await expect(service.attachStatement('pl1', 'pay-by-admin', actor('leader'), Buffer.from('%PDF-1.7'))).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'pay-by-admin', pledgeId: 'pl1', tenantId: 'church-a', recordedById: 'leader' } });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('gives leaders no way to delete a payment once recorded', () => {
    expect(Object.getOwnPropertyNames(LeaderPledgesController.prototype)).not.toContain('removeOwn');
    expect(Object.getOwnPropertyNames(PledgePaymentsService.prototype)).not.toContain('removeOwn');
  });
});

describe('the reminder job', () => {
  it('never sends the same reminder twice', async () => {
    const reminderCreate = jest.fn().mockResolvedValueOnce({}).mockRejectedValue(unique());
    const prisma = {
      pledgeCampaign: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', title: 'Building Project' }) },
      leaderPledge: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'pl1', profileId: 'p1', startMonth: '2027-01', Payments: [], Revisions: [{ monthlyAmountKobo: 5_000_000n, dueDay: 5, status: 'ACTIVE', effectiveFromMonth: '2027-01', createdAt: new Date('2027-01-01') }] },
        ]),
      },
      member: { findMany: jest.fn().mockResolvedValue([{ profileId: 'p1', firstName: 'Ada', email: 'ada@example.com' }]) },
      leaderPledgeReminder: { create: reminderCreate },
    };
    const mail = { dispatch: jest.fn() };
    const service = new PledgeRemindersService(prisma as never, mail as never, config as never);
    const day = new Date('2027-01-03T08:00:00Z');
    expect(await service.run(day)).toEqual({ sent: 1 });
    expect(await service.run(day)).toEqual({ sent: 0 });
    expect(mail.dispatch).toHaveBeenCalledTimes(1);
    expect(mail.dispatch.mock.calls[0][0]).toMatchObject({ to: 'ada@example.com', subject: expect.stringContaining('5 January 2027') });
    expect(JSON.stringify(mail.dispatch.mock.calls[0][0])).not.toMatch(new RegExp(String.fromCharCode(0x2014)));
  });
});

describe('campaigns', () => {
  it('can be created without a monthly target', async () => {
    const input = parseSchema(campaignSchema, { title: 'Building Project', startMonth: '2027-01' });
    expect(input.targetMonthly).toBeUndefined();
    const create = jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...data, status: 'DRAFT', description: null, endMonth: null, createdAt: new Date() }));
    const service = new PledgeAdminService({ pledgeCampaign: { create } } as never, {} as never, config as never);
    const out = await service.createCampaign(input, actor('admin'));
    expect(create.mock.calls[0][0].data).toMatchObject({ targetMonthlyKobo: null, minPledgeKobo: 0n });
    expect(out.targetMonthlyKobo).toBeNull();
  });
});

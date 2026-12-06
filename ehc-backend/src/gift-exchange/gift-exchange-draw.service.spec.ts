import { BadRequestException, ConflictException } from '@nestjs/common';
import { GiftDrawStatus, GiftPairGroup } from '@prisma/client';
import { GiftExchangeDrawService } from './gift-exchange-draw.service';

const TARGET = '2026-12-06T09:00:00+01:00';
const BEFORE = new Date('2026-12-06T07:00:00Z');
const AFTER = new Date('2026-12-06T09:30:00Z');
const config = { get: (key: string) => (key === 'GIFT_EXCHANGE_TARGET_DATE' ? TARGET : 'tenant') };
const admin = { profileId: 'p-admin' } as never;

const entries = [
  { memberId: 'g1', picnic: false }, { memberId: 'g2', picnic: false }, { memberId: 'g3', picnic: false },
  { memberId: 'p1', picnic: true }, { memberId: 'p2', picnic: true },
];

function build(draw: unknown = null) {
  let savedDraw = draw;
  let control: { targetDate: Date } | null = null;
  const prisma = {
    giftExchangeDraw: {
      findUnique: jest.fn().mockImplementation(() => Promise.resolve(savedDraw)),
      findFirst: jest.fn().mockResolvedValue(draw),
      findUniqueOrThrow: jest.fn().mockImplementation(() => Promise.resolve(savedDraw)),
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve((savedDraw = { ...data, status: GiftDrawStatus.DRAFT, createdAt: AFTER, approvedAt: null, Pairs: data.Pairs.create }))),
      update: jest.fn().mockResolvedValue({}),
    },
    giftExchangeControl: {
      findUnique: jest.fn().mockImplementation(() => Promise.resolve(control)),
      upsert: jest.fn().mockImplementation(({ create, update }) =>
        Promise.resolve((control = { ...(control ?? create), ...update, targetDate: update.targetDate ?? create.targetDate }))),
    },
    giftExchangePair: {
      deleteMany: jest.fn().mockReturnValue('delete'),
      createMany: jest.fn().mockReturnValue('create'),
      update: jest.fn().mockImplementation((args) => args),
    },
    giftExchangeEntry: { findMany: jest.fn().mockResolvedValue(entries), findUnique: jest.fn().mockResolvedValue(null) },
    member: {
      findMany: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.id.in.map((id: string) => ({ id, firstName: id.toUpperCase(), lastName: 'X' })))),
      findUnique: jest.fn().mockImplementation(({ where }) => Promise.resolve({ firstName: where.id.toUpperCase(), lastName: 'X', photoUrl: null })),
    },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  return { svc: new GiftExchangeDrawService(prisma as never, config as never), prisma };
}

const draft = (status: GiftDrawStatus = GiftDrawStatus.DRAFT) => ({
  id: 'd1', status, targetDate: new Date(TARGET), createdAt: AFTER, approvedAt: null,
  Pairs: [
    { id: '1', group: GiftPairGroup.GIFT_ONLY, giverId: 'g1', receiverId: 'g2' },
    { id: '2', group: GiftPairGroup.GIFT_ONLY, giverId: 'g2', receiverId: 'g3' },
    { id: '3', group: GiftPairGroup.GIFT_ONLY, giverId: 'g3', receiverId: 'g1' },
    { id: '4', group: GiftPairGroup.PICNIC, giverId: 'p1', receiverId: 'p2' },
    { id: '5', group: GiftPairGroup.PICNIC, giverId: 'p2', receiverId: 'p1' },
  ],
});

describe('GiftExchangeDrawService', () => {
  it('makes no draw before the countdown ends', async () => {
    const { svc, prisma } = build();
    prisma.giftExchangeDraw.findFirst.mockResolvedValue(null);
    expect(await svc.adminView(BEFORE)).toEqual({ opensAt: '2026-12-06T09:00:00.000+01:00', draw: null });
    expect(prisma.giftExchangeDraw.create).not.toHaveBeenCalled();
  });

  it('does not make the draw automatically when the countdown ends', async () => {
    const { svc, prisma } = build();
    const view = await svc.adminView(AFTER);
    expect(prisma.giftExchangeDraw.create).not.toHaveBeenCalled();
    expect(view.draw).toBeNull();
  });

  it('shuffles both groups when the admin chooses to shuffle now', async () => {
    const { svc, prisma } = build();
    const view = await svc.shuffleNow(admin, AFTER);
    expect(prisma.giftExchangeDraw.create).toHaveBeenCalledTimes(1);
    expect(view.draw!.status).toBe(GiftDrawStatus.DRAFT);
    const [gift, picnic] = view.draw!.groups;
    expect(gift.pairs.map((p) => p.giverId).sort()).toEqual(['g1', 'g2', 'g3']);
    expect(picnic.pairs.map((p) => p.giverId).sort()).toEqual(['p1', 'p2']);
    expect(view.draw!.notInDraw).toEqual([]);
    expect(view.draw!.noLongerIn).toEqual([]);
  });

  it('starts a three-hour countdown and allows the admin to move its deadline', async () => {
    const { svc, prisma } = build();
    await svc.startCountdown(admin, BEFORE);
    expect(prisma.giftExchangeControl.upsert).toHaveBeenLastCalledWith(expect.objectContaining({
      create: expect.objectContaining({ targetDate: new Date(BEFORE.getTime() + 3 * 60 * 60 * 1000) }),
    }));
    await svc.setTarget(admin, new Date('2026-12-06T12:00:00Z'), BEFORE);
    expect(await svc.targetDate(BEFORE)).toEqual(new Date('2026-12-06T12:00:00Z'));
  });

  it('hides the match from members until approved, then shows who they buy for', async () => {
    expect(await build(draft()).svc.forMember('g1', AFTER)).toEqual({ pairing: 'PENDING', buyingFor: null });
    expect(await build(draft(GiftDrawStatus.APPROVED)).svc.forMember('g1', AFTER))
      .toEqual({ pairing: 'APPROVED', buyingFor: { name: 'G2 X', photoUrl: null } });
    expect(await build(null).svc.forMember('g1', BEFORE)).toEqual({ pairing: null, buyingFor: null });
  });

  it('lists who signed up or left since the draw', async () => {
    const { svc, prisma } = build(draft());
    prisma.giftExchangeEntry.findMany.mockResolvedValue([...entries.filter((e) => e.memberId !== 'g3'), { memberId: 'late', picnic: false }]);
    const view = await svc.adminView(AFTER);
    expect(view.draw!.notInDraw).toEqual([{ memberId: 'late', name: 'LATE X', group: GiftPairGroup.GIFT_ONLY }]);
    expect(view.draw!.noLongerIn).toEqual([{ memberId: 'g3', name: 'G3 X' }]);
  });

  it('changes and approves only while a draft', async () => {
    const approved = build(draft(GiftDrawStatus.APPROVED)).svc;
    await expect(approved.setReceiver('g1', 'g3')).rejects.toBeInstanceOf(ConflictException);
    await expect(approved.redo()).rejects.toBeInstanceOf(ConflictException);
    await expect(approved.approve(admin)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a change that would leave someone buying for themselves', async () => {
    await expect(build(draft()).svc.setReceiver('g1', 'g3')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('approves a draft and records who approved it', async () => {
    const { svc, prisma } = build(draft());
    await svc.approve(admin);
    expect(prisma.giftExchangeDraw.update).toHaveBeenCalledWith({
      where: { id: 'd1' },
      data: { status: GiftDrawStatus.APPROVED, approvedById: 'p-admin', approvedAt: expect.any(Date) },
    });
  });

  it('reshuffles one group only from who is signed up now', async () => {
    const { svc, prisma } = build(draft());
    await svc.redo(GiftPairGroup.PICNIC);
    expect(prisma.giftExchangePair.deleteMany).toHaveBeenCalledWith({ where: { drawId: 'd1', group: { in: [GiftPairGroup.PICNIC] } } });
    const created = prisma.giftExchangePair.createMany.mock.calls[0][0].data;
    expect(created.map((p: { giverId: string }) => p.giverId).sort()).toEqual(['p1', 'p2']);
  });

  describe('keeping the draft in step with sign-ups', () => {
    const now = () => jest.useFakeTimers({ now: AFTER });
    afterEach(() => jest.useRealTimers());

    it('slots a late sign-up into their group, changing one link', async () => {
      now();
      const { svc, prisma } = build(draft());
      prisma.giftExchangeEntry.findUnique.mockResolvedValue({ status: 'INTERESTED', giftExchange: true, picnic: true });
      await svc.syncMember('late');
      const ops = prisma.$transaction.mock.calls[0][0];
      expect(prisma.giftExchangePair.update).toHaveBeenCalledTimes(1);
      expect(prisma.giftExchangePair.update.mock.calls[0][0].data).toEqual({ receiverId: 'late' });
      expect(prisma.giftExchangePair.createMany.mock.calls[0][0].data).toEqual([
        expect.objectContaining({ drawId: 'd1', group: GiftPairGroup.PICNIC, giverId: 'late' }),
      ]);
      expect(ops).toHaveLength(2);
    });

    it('closes the gap when a paired member withdraws', async () => {
      now();
      const { svc, prisma } = build(draft());
      await svc.syncMember('g2');
      expect(prisma.giftExchangePair.deleteMany).toHaveBeenCalledWith({ where: { drawId: 'd1', giverId: { in: ['g2'] } } });
      expect(prisma.giftExchangePair.update.mock.calls[0][0]).toEqual({
        where: { drawId_giverId: { drawId: 'd1', giverId: 'g1' } }, data: { receiverId: 'g3' },
      });
    });

    it('leaves approved pairs alone', async () => {
      now();
      const { svc, prisma } = build(draft(GiftDrawStatus.APPROVED));
      await svc.syncMember('g2');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(await svc.registrationOpen()).toBe(false);
    });

    it('does nothing before the countdown ends', async () => {
      jest.useFakeTimers({ now: BEFORE });
      const { svc, prisma } = build(null);
      prisma.giftExchangeDraw.findFirst.mockResolvedValue(null);
      await svc.syncMember('g2');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(await svc.registrationOpen()).toBe(true);
    });
  });
});

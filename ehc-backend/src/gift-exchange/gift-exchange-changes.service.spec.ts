import { GiftDrawStatus, GiftPairGroup } from '@prisma/client';
import { GiftExchangeChangesService } from './gift-exchange-changes.service';

const NOW = new Date('2026-12-25T10:00:00Z');
const admin = { profileId: 'p-admin', userId: 'u-admin' } as never;
const { GIFT_ONLY, PICNIC } = GiftPairGroup;
const pair = (group: GiftPairGroup, giverId: string, receiverId: string) => ({ id: giverId, group, giverId, receiverId });
// a -> b -> c -> a exchange only; x <-> y with the picnic.
const approved = {
  id: 'd1', status: GiftDrawStatus.APPROVED, approvedAt: new Date('2026-12-24T08:00:00Z'),
  Pairs: [pair(GIFT_ONLY, 'a', 'b'), pair(GIFT_ONLY, 'b', 'c'), pair(GIFT_ONLY, 'c', 'a'), pair(PICNIC, 'x', 'y'), pair(PICNIC, 'y', 'x')],
};

function build({ draw = approved as unknown, emailed = true, entry = null as unknown, earlier = 0, noEmail = [] as string[] } = {}) {
  const op = (name: string) => jest.fn().mockImplementation((args) => ({ name, ...args }));
  const prisma = {
    member: {
      findMany: jest.fn().mockImplementation(({ where }) =>
        Promise.resolve((where.id.in ?? []).map((id: string) => ({
          id, firstName: id.toUpperCase(), lastName: 'Z', status: 'ACTIVE', email: noEmail.includes(id) ? null : `${id}@mail.test`,
        })))),
      findFirst: jest.fn().mockImplementation(({ where }) => Promise.resolve(where.id === 'gone' ? null : { firstName: where.id.toUpperCase(), lastName: 'Z' })),
    },
    giftExchangeEntry: { findUnique: jest.fn().mockResolvedValue(entry), updateMany: op('entry.updateMany'), upsert: op('entry.upsert') },
    auditLog: { count: jest.fn().mockResolvedValue(earlier), create: op('audit') },
    $transaction: jest.fn().mockResolvedValue([]),
  };
  const draws = {
    currentDraw: jest.fn().mockResolvedValue(draw),
    writeEdit: jest.fn().mockImplementation((_id, edit) => [{ name: 'edit', edit }]),
    adminView: jest.fn().mockResolvedValue({ opensAt: 'x', draw: null }),
  };
  const emails = { lastSend: jest.fn().mockResolvedValue(emailed ? { createdAt: NOW, after: { date: '2026-12-26' } } : null) };
  const deliverBatch = jest.fn().mockResolvedValue(undefined);
  const config = { get: (k: string) => (k === 'FRONTEND_URL' ? 'https://church.test' : 'tenant') };
  const svc = new GiftExchangeChangesService(prisma as never, draws as never, emails as never, { deliverBatch } as never, config as never);
  const sent = () => (deliverBatch.mock.calls[0]?.[0] ?? []).map((e: { to: string; subject: string }) => [e.to, e.subject]);
  return { svc, prisma, draws, deliverBatch, sent };
}
const CHANGED = 'Your gift exchange partner has changed';

describe('GiftExchangeChangesService', () => {
  it('removes: joins the two either side and emails only the giver', async () => {
    const { svc, draws, deliverBatch, sent } = build();
    const res = await svc.remove(admin, 'b', NOW);
    expect(res.changes).toEqual([{ giverName: 'A Z', receiverName: 'C Z', emailed: true }]);
    expect(sent()).toEqual([['a@mail.test', CHANGED]]);
    expect(deliverBatch.mock.calls[0][0][0].text).toContain('Saturday, 26 December 2026');
    expect(draws.writeEdit).toHaveBeenCalledWith('d1', { deletes: ['b'], updates: [{ giverId: 'a', receiverId: 'c' }], creates: [] });
  });

  it('replaces: the new member takes the exact place and is signed up', async () => {
    const { svc, prisma, draws, sent } = build();
    const res = await svc.replace(admin, 'b', 'n', NOW);
    expect(res.changes).toEqual([
      { giverName: 'A Z', receiverName: 'N Z', emailed: true },
      { giverName: 'N Z', receiverName: 'C Z', emailed: true },
    ]);
    // The newcomer never had a partner, so theirs is not a "changed" email.
    expect(sent()).toEqual([['a@mail.test', CHANGED], ['n@mail.test', 'Your gift exchange partner']]);
    expect(draws.writeEdit).toHaveBeenCalledWith('d1', {
      deletes: ['b'], updates: [{ giverId: 'a', receiverId: 'n' }], creates: [{ group: GIFT_ONLY, giverId: 'n', receiverId: 'c' }],
    });
    expect(prisma.giftExchangeEntry.upsert.mock.calls[0][0].update).toMatchObject({ status: 'INTERESTED', giftExchange: true, picnic: false });
  });

  it('replaces someone in a circle of two', async () => {
    const res = await build().svc.replace(admin, 'x', 'n', NOW);
    expect(res.changes.map((c) => `${c.giverName}>${c.receiverName}`)).toEqual(['N Z>Y Z', 'Y Z>N Z']);
  });

  it('refuses a replacement already paired, not active, or coming to the picnic', async () => {
    await expect(build().svc.replace(admin, 'b', 'x', NOW)).rejects.toThrow('already in the pairs');
    await expect(build().svc.replace(admin, 'b', 'gone', NOW)).rejects.toThrow('not an active member');
    const picnicker = build({ entry: { status: 'INTERESTED', picnic: true } });
    await expect(picnicker.svc.replace(admin, 'b', 'n', NOW)).rejects.toThrow('coming to the picnic');
    await expect(picnicker.svc.replace(admin, 'x', 'n', NOW)).resolves.toBeDefined();
  });

  it('moves to the picnic group, keeping both circles whole', async () => {
    const { svc, prisma, draws } = build();
    const res = await svc.move(admin, 'b', PICNIC, NOW);
    expect(res.changes).toHaveLength(3);
    const [[, removal], [, insertion]] = draws.writeEdit.mock.calls;
    expect(removal).toEqual({ deletes: ['b'], updates: [{ giverId: 'a', receiverId: 'c' }], creates: [] });
    const [{ giverId, receiverId }] = insertion.updates;
    expect(receiverId).toBe('b');
    expect(insertion.creates).toEqual([{ group: PICNIC, giverId: 'b', receiverId: giverId === 'x' ? 'y' : 'x' }]);
    expect(prisma.giftExchangeEntry.updateMany.mock.calls[0][0].data).toEqual({ giftExchange: true, picnic: true });
  });

  it('refuses to strand someone, move to the same group, or touch a draft', async () => {
    await expect(build().svc.remove(admin, 'x', NOW)).rejects.toThrow('without a partner');
    await expect(build().svc.move(admin, 'x', GIFT_ONLY, NOW)).rejects.toThrow('without a partner');
    await expect(build().svc.move(admin, 'b', GIFT_ONLY, NOW)).rejects.toThrow('already in that group');
    await expect(build().svc.remove(admin, 'zz', NOW)).rejects.toThrow('not in the pairs');
    await expect(build({ draw: { ...approved, status: GiftDrawStatus.DRAFT } }).svc.remove(admin, 'b', NOW)).rejects.toThrow('not approved');
  });

  it('changes nothing when the emails fail', async () => {
    const { svc, prisma, deliverBatch } = build();
    deliverBatch.mockRejectedValueOnce(new Error('down'));
    await expect(svc.replace(admin, 'b', 'n', NOW)).rejects.toThrow('Nothing was changed');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('uses a new email key after each saved change, so the same pair can be emailed again', async () => {
    const key = async (earlier: number) => {
      const b = build({ earlier });
      await b.svc.remove(admin, 'b', NOW);
      return b.deliverBatch.mock.calls[0][1];
    };
    expect(await key(0)).toBe(await key(0));
    expect(await key(0)).not.toBe(await key(2));
  });

  it('sends nothing if partners were never emailed, and reports who has no email', async () => {
    const quiet = build({ emailed: false });
    expect(await quiet.svc.remove(admin, 'b', NOW)).toMatchObject({ partnersEmailed: false, changes: [{ emailed: false }] });
    expect(quiet.deliverBatch).not.toHaveBeenCalled();
    const res = await build({ noEmail: ['a'] }).svc.replace(admin, 'b', 'n', NOW);
    expect(res.changes.map((c) => c.emailed)).toEqual([false, true]);
  });

  it('searches by every word typed, leaving out people already paired', async () => {
    const { svc, prisma } = build();
    prisma.member.findMany.mockResolvedValue([{ id: 'n', firstName: 'New', lastName: 'Person' }]);
    expect(await svc.candidates('n')).toEqual([]);
    expect(await svc.candidates(' new  person ')).toEqual([{ id: 'n', name: 'New Person' }]);
    const { where } = prisma.member.findMany.mock.calls[0][0];
    expect(where.AND).toHaveLength(2);
    expect(where.id.notIn).toEqual(['a', 'b', 'c', 'x', 'y']);
  });
});

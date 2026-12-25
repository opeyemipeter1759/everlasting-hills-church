import { GiftDrawStatus, GiftPairGroup } from '@prisma/client';
import { GiftExchangeEmailsService } from './gift-exchange-emails.service';

const NOW = new Date('2026-12-24T10:00:00Z');
const APPROVED_AT = new Date('2026-12-24T08:47:29Z');
const admin = { profileId: 'p-admin', userId: 'u-admin' } as never;
const pair = (giverId: string, receiverId: string) => ({ id: giverId, group: GiftPairGroup.GIFT_ONLY, giverId, receiverId });
const approved = { id: 'd1', status: GiftDrawStatus.APPROVED, approvedAt: APPROVED_AT, Pairs: [pair('b', 'c'), pair('a', 'b'), pair('c', 'a')] };
const member = (id: string, firstName: string, over = {}) => ({ id, firstName, lastName: 'X', email: `${id}@mail.test`, status: 'ACTIVE', ...over });

function build(draw: unknown = approved, members = [member('a', 'Ada'), member('b', 'Bola'), member('c', 'Chidi')]) {
  let log: { createdAt: Date } | null = null;
  const prisma = {
    member: { findMany: jest.fn().mockResolvedValue(members) },
    auditLog: {
      findFirst: jest.fn().mockImplementation(({ where }) => Promise.resolve(log && log.createdAt >= where.createdAt.gte ? log : null)),
      create: jest.fn().mockImplementation(({ data }) => Promise.resolve((log = data))),
    },
  };
  const deliverBatch = jest.fn().mockResolvedValue(undefined);
  const removeFromApproved = jest.fn().mockResolvedValue({ opensAt: 'x', draw: null });
  const config = { get: (key: string) => (key === 'FRONTEND_URL' ? 'https://church.test/' : 'tenant') };
  const svc = new GiftExchangeEmailsService(prisma as never, { currentDraw: jest.fn().mockResolvedValue(draw), removeFromApproved } as never, { deliverBatch } as never, config as never);
  return { svc, prisma, deliverBatch, removeFromApproved };
}

describe('GiftExchangeEmailsService', () => {
  it('emails each giver only their own partner, with the date', async () => {
    const { svc, deliverBatch } = build();
    expect(await svc.send(admin, '2026-12-26', NOW)).toEqual({ emailedAt: NOW.toISOString(), sent: 3, notEmailed: [] });
    const [emails, key] = deliverBatch.mock.calls[0];
    expect(key).toBe(`gift-partner/d1/${APPROVED_AT.getTime()}`);
    expect(emails.map((e: { to: string }) => e.to)).toEqual(['a@mail.test', 'b@mail.test', 'c@mail.test']);
    for (const body of [emails[0].text, emails[0].html]) {
      expect(body).toContain('Bola X');
      expect(body).not.toContain('Chidi');
      expect(body).toContain('Saturday, 26 December 2026');
      expect(body).toContain('https://church.test/dashboard');
    }
  });

  it('sends once per approval, and again after the pairs are approved again', async () => {
    const { svc, deliverBatch } = build();
    expect(await svc.status(NOW)).toEqual({ emailedAt: null });
    await svc.send(admin, '2026-12-26', NOW);
    expect(await svc.status(NOW)).toEqual({ emailedAt: NOW.toISOString() });
    await expect(svc.send(admin, '2026-12-26', NOW)).rejects.toThrow('already been emailed');
    expect(deliverBatch).toHaveBeenCalledTimes(1);

    const { svc: again, prisma } = build({ ...approved, approvedAt: new Date('2026-12-24T11:00:00Z') });
    await prisma.auditLog.create({ data: { createdAt: NOW } });
    expect(await again.status(NOW)).toEqual({ emailedAt: null });
  });

  it('reports who could not be emailed', async () => {
    const { svc, deliverBatch } = build(approved, [member('a', 'Ada', { email: null }), member('b', 'Bola', { status: 'INACTIVE' }), member('c', 'Chidi')]);
    expect(await svc.send(admin, '2026-12-26', NOW)).toMatchObject({ sent: 1, notEmailed: ['Ada X', 'Bola X'] });
    expect(deliverBatch.mock.calls[0][0]).toHaveLength(1);
  });

  it('passes on why the emails failed and leaves the send open to retry', async () => {
    const { svc, prisma, deliverBatch } = build();
    deliverBatch.mockRejectedValueOnce(new Error('API key is invalid'));
    await expect(svc.send(admin, '2026-12-26', NOW)).rejects.toThrow('API key is invalid');
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
    await expect(svc.send(admin, '2026-12-26', NOW)).resolves.toMatchObject({ sent: 3 });
  });

  it.each([null, { ...approved, status: GiftDrawStatus.DRAFT, approvedAt: null }])('refuses before approval', async (draw) => {
    const { svc, deliverBatch } = build(draw);
    await expect(svc.send(admin, '2026-12-26', NOW)).rejects.toThrow('Approve the pairs');
    expect(deliverBatch).not.toHaveBeenCalled();
  });

  it.each(['2026-12-23', '2026-02-30'])('refuses the date %s', async (date) => {
    const { svc, deliverBatch } = build();
    await expect(svc.send(admin, date, NOW)).rejects.toThrow(/date/);
    expect(deliverBatch).not.toHaveBeenCalled();
  });

  describe('removing a member from the approved pairs', () => {
    it('joins the two people either side and emails only the giver', async () => {
      const { svc, deliverBatch, removeFromApproved } = build();
      await svc.send(admin, '2026-12-26', NOW);
      deliverBatch.mockClear();
      // a -> b -> c: without b, a buys for c.
      const res = await svc.removeMember(admin, 'b', NOW);
      expect(res.changed).toEqual({ giverName: 'Ada X', receiverName: 'Chidi X', emailed: true, partnersEmailed: true });
      const [emails] = deliverBatch.mock.calls[0];
      expect(emails).toHaveLength(1);
      expect(emails[0]).toMatchObject({ to: 'a@mail.test', subject: 'Your gift exchange partner has changed' });
      expect(emails[0].text).toContain('Chidi X');
      expect(emails[0].text).toContain('Saturday, 26 December 2026');
      expect(removeFromApproved).toHaveBeenCalledWith('d1', { deletes: ['b'], updates: [{ giverId: 'a', receiverId: 'c' }], creates: [] }, 'b', admin, NOW);
    });

    it('changes nothing when the email fails', async () => {
      const { svc, deliverBatch, removeFromApproved } = build();
      await svc.send(admin, '2026-12-26', NOW);
      deliverBatch.mockRejectedValueOnce(new Error('down'));
      await expect(svc.removeMember(admin, 'b', NOW)).rejects.toThrow('Nothing was changed');
      expect(removeFromApproved).not.toHaveBeenCalled();
    });

    it('sends no email when partners were never emailed', async () => {
      const { svc, deliverBatch, removeFromApproved } = build();
      expect((await svc.removeMember(admin, 'b', NOW)).changed).toMatchObject({ emailed: false, partnersEmailed: false });
      expect(deliverBatch).not.toHaveBeenCalled();
      expect(removeFromApproved).toHaveBeenCalledTimes(1);
    });

    it('refuses someone not in the pairs, a circle of two, or a draft', async () => {
      await expect(build().svc.removeMember(admin, 'zz', NOW)).rejects.toThrow('not in the pairs');
      await expect(build({ ...approved, Pairs: [pair('a', 'b'), pair('b', 'a')] }).svc.removeMember(admin, 'b', NOW)).rejects.toThrow('without a partner');
      await expect(build({ ...approved, status: GiftDrawStatus.DRAFT }).svc.removeMember(admin, 'b', NOW)).rejects.toThrow('not approved');
    });
  });
});

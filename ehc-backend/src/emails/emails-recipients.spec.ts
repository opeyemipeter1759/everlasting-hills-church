import { EmailsRecipientsService } from './emails-recipients.service';

function service(visitors: object[], members: object[]) {
  const prisma = {
    visitor: { findMany: jest.fn().mockResolvedValue(visitors) },
    member: { findMany: jest.fn().mockResolvedValue(members) },
  };
  const config = { get: () => 'tenant-1' };
  return { svc: new EmailsRecipientsService(prisma as never, config as never), prisma };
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

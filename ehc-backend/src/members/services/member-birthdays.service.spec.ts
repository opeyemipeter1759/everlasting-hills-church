import { MemberBirthdaysService } from './member-birthdays.service';

describe('MemberBirthdaysService', () => {
  it('only lists active members: a deactivated account no longer shows its birthday', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const svc = new MemberBirthdaysService({ member: { findMany } } as never, { get: () => 'tenant' } as never);
    await svc.getUpcomingBirthdays(7);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ tenantId: 'tenant', status: 'ACTIVE', dateOfBirth: { not: null } }),
    }));
  });
});

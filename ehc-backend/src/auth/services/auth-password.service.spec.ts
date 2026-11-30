import { ServiceUnavailableException } from '@nestjs/common';
import { AuthPasswordService } from './auth-password.service';

function build(signOutError: { message: string } | null = null) {
  const user = {
    id: 'user-1',
    email: 'ada@example.com',
    user_metadata: { full_name: 'Ada Obi', needs_password_change: true },
  };
  const getUser = jest.fn().mockResolvedValue({ data: { user }, error: null });
  const updateUserById = jest.fn().mockResolvedValue({ error: null });
  const signOut = jest.fn().mockResolvedValue({ error: signOutError });
  const admin = { auth: { admin: { updateUserById, signOut } } };
  const supabase = {
    anonClient: { auth: { getUser } },
    createAdminClient: jest.fn().mockReturnValue(admin),
  };
  const events = { emit: jest.fn() };
  const config = { get: jest.fn().mockReturnValue('https://everlastinghills.church') };
  const service = new AuthPasswordService(events as never, supabase as never, config as never);

  return { service, updateUserById, signOut };
}

describe('AuthPasswordService', () => {
  it('changes the password and revokes every session', async () => {
    const { service, updateUserById, signOut } = build();

    await expect(service.changePassword('Bearer access-token', 'new-password')).resolves.toMatchObject({
      success: true,
    });

    expect(updateUserById).toHaveBeenCalledWith('user-1', {
      password: 'new-password',
      user_metadata: { full_name: 'Ada Obi', needs_password_change: false },
    });
    expect(signOut).toHaveBeenCalledWith('access-token', 'global');
  });

  it('reports when password changed but global session revocation failed', async () => {
    const { service, updateUserById, signOut } = build({ message: 'Auth service unavailable' });

    await expect(service.changePassword('Bearer access-token', 'new-password')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(updateUserById).toHaveBeenCalled();
    expect(signOut).toHaveBeenCalledWith('access-token', 'global');
  });
});

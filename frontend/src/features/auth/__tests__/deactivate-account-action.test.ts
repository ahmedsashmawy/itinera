import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.hoisted(() => vi.fn());
const serverApiFetchMock = vi.hoisted(() => vi.fn());
const cookieStore = vi.hoisted(() => ({ delete: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('next/headers', () => ({ cookies: async () => cookieStore }));
vi.mock('@/lib/api/server', () => ({ serverApiFetch: serverApiFetchMock }));

import { deactivateAccount } from '../deactivate-account-action';

const USER_ID = 'a'.repeat(24);

describe('deactivateAccount (ACC-12, ITN-21)', () => {
  beforeEach(() => {
    revalidatePathMock.mockReset();
    serverApiFetchMock.mockReset();
    cookieStore.delete.mockReset();
  });

  it('deactivates, clears both cookies, and drops the cached public pages', async () => {
    serverApiFetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, data: { id: USER_ID } })
      .mockResolvedValueOnce({ ok: true, status: 200, data: { success: true } });

    await expect(deactivateAccount()).resolves.toEqual({ ok: true });

    expect(serverApiFetchMock).toHaveBeenLastCalledWith('/api/users/me', { method: 'DELETE' });
    expect(cookieStore.delete).toHaveBeenCalledWith({ name: 'access', path: '/' });
    expect(cookieStore.delete).toHaveBeenCalledWith({ name: 'refresh', path: '/api/auth' });
    expect(revalidatePathMock).toHaveBeenCalledWith(`/authors/${USER_ID}`);
    expect(revalidatePathMock).toHaveBeenCalledWith('/blog/[id]', 'page');
    expect(revalidatePathMock).toHaveBeenCalledWith('/itineraries/public/[id]', 'page');
  });

  it('passes the backend refusal through and touches neither cookies nor cache', async () => {
    serverApiFetchMock
      .mockResolvedValueOnce({ ok: true, status: 200, data: { id: USER_ID } })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        error: { message: 'Cancel or complete your upcoming bookings before deactivating the account.' },
      });

    await expect(deactivateAccount()).resolves.toEqual({
      ok: false,
      status: 409,
      message: 'Cancel or complete your upcoming bookings before deactivating the account.',
    });
    expect(cookieStore.delete).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('does nothing without a signed-in session', async () => {
    serverApiFetchMock.mockResolvedValueOnce({ ok: false, status: 401, error: null });
    const result = await deactivateAccount();
    expect(result.ok).toBe(false);
    expect(serverApiFetchMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

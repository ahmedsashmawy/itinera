'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

export type DeactivateAccountResult = { ok: true } | { ok: false; status: number; message: string };

/**
 * ACC-12 with ITN-21 / GEN-10: deactivate the signed-in account, then drop the
 * cached public pages that showed its posts and itineraries (ISR, 60 s).
 *
 * The deactivation runs here rather than in the browser because, once it
 * succeeds, the session is gone and nothing could prove who asked for the cache
 * refresh. Doing both in one action means only the account's own owner, signed
 * in, can trigger it. The backend's cookie-clearing headers do not reach the
 * browser through a server-side call, so the action clears both cookies itself
 * (same names and paths as `backend/src/modules/auth/cookies.ts`).
 */
export async function deactivateAccount(): Promise<DeactivateAccountResult> {
  const me = await serverApiFetch<UserProfile>('/api/users/me');
  if (!me.ok || !me.data?.id) {
    return {
      ok: false,
      status: me.status,
      message: me.error?.message ?? 'Sign in again to deactivate your account.',
    };
  }

  const result = await serverApiFetch<{ success: boolean }>('/api/users/me', { method: 'DELETE' });
  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      message: result.error?.message ?? 'Could not deactivate your account right now.',
    };
  }

  const store = await cookies();
  store.delete({ name: 'access', path: '/' });
  store.delete({ name: 'refresh', path: '/api/auth' });

  // The author page is known; the hidden posts and itineraries could be any
  // number of pages, so every cached story and public itinerary is refreshed.
  revalidatePath(`/authors/${me.data.id}`);
  revalidatePath('/blog/[id]', 'page');
  revalidatePath('/itineraries/public/[id]', 'page');
  return { ok: true };
}

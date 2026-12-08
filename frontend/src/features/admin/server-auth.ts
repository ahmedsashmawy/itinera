import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

/**
 * ACC-13..17: every `/admin/**` segment re-checks the role on the server so a
 * non-admin can never receive admin rows, even though Next.js may render the
 * page and the layout concurrently. `null` means the layout owns the forbidden
 * UI and the page must render nothing.
 */
export async function requireAdmin(): Promise<UserProfile | null> {
  const me = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!me.ok || !me.data) {
    redirect('/login?next=%2Fadmin');
  }
  if (me.data.role !== 'admin') return null;
  return me.data;
}

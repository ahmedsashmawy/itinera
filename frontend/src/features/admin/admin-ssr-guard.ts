import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

/** SSR guard for read-only admin tables; false means the layout owns the forbidden UI. */
export async function requireAdminUser(nextPath: string): Promise<boolean> {
  const me = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!me.ok || !me.data) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return me.data.role === 'admin';
}

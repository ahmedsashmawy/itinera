import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

export function getBlogSession() {
  return serverApiFetch<UserProfile>('/api/auth/me');
}

export async function requireBlogAuthor(returnTo: string) {
  const session = await getBlogSession();
  if (session.status === 401 || session.status === 403) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  if (!session.ok || !session.data) throw new Error('Unable to load your blog account.');
  if (session.data.mustChangePassword) redirect('/change-password');
  return session.data;
}

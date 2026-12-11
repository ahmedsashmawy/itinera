'use server';

import { revalidatePath } from 'next/cache';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import type { ReportTargetType } from './admin-data-types';

/**
 * GEN-10: the public story, author and itinerary pages are ISR (60 s). Once an
 * admin hides or deletes content, drop every cached page of that kind so the
 * content disappears now rather than at the next revalidation. Moderation is
 * rare, so clearing the whole route is cheaper than resolving which page holds
 * a comment. Only a verified admin session may trigger it.
 */
const PAGES_BY_TARGET: Record<ReportTargetType, readonly string[]> = {
  post: ['/blog/[id]', '/authors/[id]'],
  comment: ['/blog/[id]', '/authors/[id]'],
  review: [],
  itinerary: ['/itineraries/public/[id]'],
};

export async function revalidateModeratedContent(targetType: ReportTargetType): Promise<boolean> {
  const pages = PAGES_BY_TARGET[targetType];
  if (!pages) return false;

  const me = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!me.ok || me.data?.role !== 'admin' || me.data.mustChangePassword) return false;

  for (const page of pages) revalidatePath(page, 'page');
  return true;
}

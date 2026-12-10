import { cache } from 'react';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

/**
 * ACC-13..17 + ACC-07a: every `/admin/**` segment re-checks the role on the
 * server so a non-admin can never receive admin rows, even though Next.js may
 * render the page and the layout concurrently. `cache` shares one `/me` fetch
 * between the layout and its page. `null` means the layout owns the forbidden
 * UI and the page must render nothing.
 */
export const requireAdmin = cache(
  async (nextPath: string = '/admin'): Promise<UserProfile | null> => {
    const me = await serverApiFetch<UserProfile>('/api/auth/me');

    if (!me.ok || !me.data) {
      redirect(`/login?next=${encodeURIComponent(nextPath)}`);
    }
    if (me.data.mustChangePassword === true) {
      redirect('/change-password');
    }
    if (me.data.role !== 'admin') return null;
    return me.data;
  },
);

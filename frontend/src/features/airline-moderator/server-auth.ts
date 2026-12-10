import { cache } from 'react';
import { redirect } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';

export type AirlineModeratorProfile = UserProfile & { providerId: string };

/**
 * FLT-01..FLT-29: every `/moderator/airline/**` segment re-checks the role on
 * the server so a hotel moderator or traveler can never receive airline rows,
 * even though Next.js may render the layout and the page concurrently.
 * `cache` shares one `/me` fetch between the layout and its page. `null` means
 * the layout owns the forbidden UI and the page must render nothing.
 */
export const requireAirlineModerator = cache(
  async (nextPath: string = '/moderator/airline'): Promise<AirlineModeratorProfile | null> => {
    const me = await serverApiFetch<UserProfile>('/api/auth/me');

    if (!me.ok || !me.data) {
      redirect(`/login?next=${encodeURIComponent(nextPath)}`);
    }
    if (me.data.mustChangePassword === true) {
      redirect('/change-password');
    }
    if (
      me.data.role !== 'moderator' ||
      me.data.providerType !== 'airline' ||
      !me.data.providerId
    ) {
      return null;
    }

    return { ...me.data, providerId: me.data.providerId };
  },
);

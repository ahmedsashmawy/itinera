import { redirect } from 'next/navigation';
import { serverApiFetch, type ServerFetchResult } from '@/lib/api/server';
import type { PagedResponse, UserProfile } from '@/lib/api/types';
import { roleHomePath } from '@/lib/auth/safe-next';
import type {
  BookingGroup,
  FlightBookingDetail,
  FlightBookingRow,
} from './my-bookings-types';

/**
 * Auth guard for every `/bookings/**` owner route: ACC-10 sign-in redirect,
 * forced password change, and the `user` role boundary from P4 §2.
 *
 * Backend outages (>= 500) throw so the route error boundary can retry instead
 * of bouncing a signed-in traveller to `/login`.
 */
export async function requireBookingsUser(nextPath: string): Promise<UserProfile> {
  const profile = await serverApiFetch<UserProfile>('/api/users/me');

  if (!profile.ok || !profile.data) {
    if (profile.status >= 500) {
      throw new Error(profile.error?.message ?? 'The account service is temporarily unavailable.');
    }

    // `mustChangePassword` locks every route except `/change-password`.
    if (profile.status === 403) {
      const session = await serverApiFetch<UserProfile>('/api/auth/me');
      if (session.ok && session.data?.mustChangePassword) {
        redirect('/change-password');
      }
    }
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (profile.data.role !== 'user') {
    redirect(roleHomePath(profile.data.role, profile.data.providerType));
  }

  return profile.data;
}

/** FLT-25: one page of the caller's flights, fixed page size 10. */
export function loadFlightBookings(
  page: number,
  group: BookingGroup,
): Promise<ServerFetchResult<PagedResponse<FlightBookingRow>>> {
  return serverApiFetch<PagedResponse<FlightBookingRow>>(
    `/api/flight-bookings?page=${page}&group=${encodeURIComponent(group)}`,
  );
}

export function loadFlightBookingDetail(
  bookingId: string,
): Promise<ServerFetchResult<FlightBookingDetail>> {
  return serverApiFetch<FlightBookingDetail>(
    `/api/flight-bookings/${encodeURIComponent(bookingId)}`,
  );
}

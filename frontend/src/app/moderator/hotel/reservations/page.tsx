import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { SearchParams } from 'nuqs/server';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse, UserProfile } from '@/lib/api/types';
import { AccessNotice } from '@/features/hotel-bookings/access-notice';
import {
  isHotelModerator,
  reservationsQuery,
  type HotelReservationRow,
} from '@/features/hotel-bookings/hotel-booking-model';
import { HotelReservationsTable } from '@/features/hotel-bookings/hotel-reservations-table';
import {
  loadReservationParams,
  normalizeReservationFilters,
} from '@/features/hotel-bookings/reservation-search-params';

/**
 * `/moderator/hotel/reservations` — SSR + client filters (HTL-22, GEN-04, GEN-05).
 * Only a hotel moderator (`role === 'moderator' && providerType === 'hotel'`)
 * sees their own hotel's reservations, 10 per page.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hotel reservations',
};

const SELF = '/moderator/hotel/reservations';

export default async function HotelReservationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const me = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!me.ok || !me.data) redirect(`/login?next=${encodeURIComponent(SELF)}`);
  const user = me.data;
  if (user.mustChangePassword) redirect('/change-password');
  if (!isHotelModerator(user)) {
    return (
      <AccessNotice
        title="Only hotel moderators can see this page"
        description="Reservations are shown to the moderator assigned to the hotel. Sign in with that account to continue."
      />
    );
  }

  const filters = normalizeReservationFilters(await loadReservationParams(searchParams));
  const res = await serverApiFetch<PagedResponse<HotelReservationRow>>(
    `/api/hotels/${encodeURIComponent(user.providerId)}/reservations?${reservationsQuery(filters)}`,
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">Reservations</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Every reservation at your hotel: guest, stay dates, rooms and status. Filter by status or by stays that
          overlap a date range (hotel-local dates).
        </p>
      </header>

      {res.ok && res.data ? (
        <HotelReservationsTable filters={filters} page={res.data} />
      ) : (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Reservations could not load</AlertTitle>
          <AlertDescription>
            {res.status === 403
              ? 'Your account is not assigned to this hotel any more. Ask an admin to check your hotel assignment.'
              : (res.error?.message ?? 'Please try again in a moment.')}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/ssr';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { AccessNotice } from '@/features/hotel-bookings/access-notice';
import { HotelBookingDetail } from '@/features/hotel-bookings/hotel-booking-detail';
import type { HotelBookingDetail as HotelBookingDetailData } from '@/features/hotel-bookings/hotel-booking-model';

/**
 * `/bookings/hotels/[id]` — SSR + client island (HTL-17, HTL-20, HTL-21, HTL-23),
 * travelers only. The booking is fetched with the session cookie on every request.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hotel reservation',
};

export default async function HotelReservationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await serverApiFetch<HotelBookingDetailData>(`/api/hotel-bookings/${encodeURIComponent(id)}`);

  if (!res.ok || !res.data) {
    if (res.status === 401) {
      redirect(`/login?next=${encodeURIComponent(`/bookings/hotels/${id}`)}`);
    }
    // A malformed id, a missing booking and another user's booking all read as not found.
    if (res.status === 400 || res.status === 404) notFound();
    if (res.status === 403) {
      const me = await serverApiFetch<UserProfile>('/api/auth/me');
      if (me.data?.mustChangePassword) redirect('/change-password');
      return (
        <AccessNotice
          title="Reservations are for traveler accounts"
          description="This page shows a traveler's own hotel reservation. Sign in with your traveler account to see it."
        />
      );
    }
    throw new Error(res.error?.message ?? 'The reservation could not load.');
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/bookings"
        className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        My bookings
      </Link>
      <HotelBookingDetail initialBooking={res.data} />
    </div>
  );
}

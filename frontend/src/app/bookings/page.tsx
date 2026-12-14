import type { Metadata } from 'next';
import Link from 'next/link';
import { Plane as AirplaneTiltIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BookingsList } from '@/features/flight-bookings/bookings-list';
import { BookingsTabs } from '@/features/flight-bookings/bookings-tabs';
import { bookingsHref, parseBookingsParams } from '@/features/flight-bookings/bookings-params';
import { HotelBookingsTab } from '@/features/flight-bookings/hotel-bookings-slot';
import { loadFlightBookings, requireBookingsUser } from '@/features/flight-bookings/server-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My bookings',
  robots: { index: false, follow: false },
};

/**
 * FLT-25 host: one SSR route for the traveller's flights and the P6 hotel
 * panel. The active tab and group come from the URL, so every filtered view is
 * linkable and a refresh restores it.
 */
export default async function BookingsPage(props: PageProps<'/bookings'>) {
  const search = await props.searchParams;
  const params = parseBookingsParams(search);

  await requireBookingsUser(bookingsHref(params));

  const flights = params.tab === 'flights' ? await loadFlightBookings(params.page, params.group) : null;

  const flightsPanel =
    params.tab !== 'flights' ? null : !flights?.ok || !flights.data ? (
      <Alert variant="destructive">
        <WarningIcon aria-hidden="true" />
        <AlertTitle>Bookings could not load</AlertTitle>
        <AlertDescription>
          {flights?.error?.message ?? 'Could not load your bookings right now. Try again in a moment.'}
        </AlertDescription>
      </Alert>
    ) : (
      <BookingsList result={flights.data} tab={params.tab} group={params.group} />
    );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            My bookings
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Flight and hotel reservations in one place. Open a booking for its itinerary, e-ticket,
            refund terms and passenger details.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/flights">
            <AirplaneTiltIcon data-icon="inline-start" aria-hidden="true" />
            Search flights
          </Link>
        </Button>
      </header>

      <BookingsTabs
        tab={params.tab}
        flights={flightsPanel}
        hotels={params.tab === 'hotels' ? <HotelBookingsTab /> : null}
      />
    </div>
  );
}

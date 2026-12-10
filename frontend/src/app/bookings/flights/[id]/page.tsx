import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { WarningIcon } from '@phosphor-icons/react/dist/ssr';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FlightBookingDetailView } from '@/features/flight-bookings/flight-booking-detail';
import { loadFlightBookingDetail, requireBookingsUser } from '@/features/flight-bookings/server-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Flight booking details',
  robots: { index: false, follow: false },
};

const objectId = /^[0-9a-f]{24}$/i;

/**
 * SSR owner guard then a server fetch of one flight booking. A 404 (missing or
 * not owned) stays a 404 rather than leaking whether another traveller's id
 * exists; transport failures reach the route error boundary.
 */
export default async function FlightBookingDetailPage(
  props: PageProps<'/bookings/flights/[id]'>,
) {
  const { id } = await props.params;
  if (!objectId.test(id)) notFound();

  const returnTo = `/bookings/flights/${id}`;
  await requireBookingsUser(returnTo);

  const result = await loadFlightBookingDetail(id);
  if (!result.ok || !result.data) {
    if (result.status === 404) notFound();
    if (result.status === 401 || result.status === 403) {
      redirect(`/login?next=${encodeURIComponent(returnTo)}`);
    }
    if (result.status >= 500) {
      throw new Error(result.error?.message ?? 'The booking service is temporarily unavailable.');
    }
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-20 sm:px-6">
        <h1 className="font-display text-2xl font-semibold text-foreground">
          Booking details could not load
        </h1>
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>We could not open this booking</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'Check the link and try again in a moment.'}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return <FlightBookingDetailView booking={result.data} />;
}

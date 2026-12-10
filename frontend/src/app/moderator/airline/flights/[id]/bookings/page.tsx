import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import type { FlightBookingsResponse } from '@/features/airline-moderator/types';
import { BookingsManifest } from '@/features/airline-moderator/bookings-manifest';
import { requireAirlineModerator } from '@/features/airline-moderator/server-auth';
import type { FlightDetail } from '@/features/flights/flight-detail';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Flight passenger manifest',
};

export default async function FlightBookingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const moderator = await requireAirlineModerator();
  if (!moderator) return null;

  const { id } = await params;
  // The flights service validates the id as a Mongo ObjectId and answers 400
  // for anything else; a malformed link is a missing page, not a server error.
  if (!/^[0-9a-f]{24}$/i.test(id)) notFound();
  const encodedId = encodeURIComponent(id);

  const [bookingsResult, flightResult] = await Promise.all([
    serverApiFetch<FlightBookingsResponse>(`/api/flights/${encodedId}/bookings?page=1`),
    serverApiFetch<FlightDetail>(`/api/flights/${encodedId}`),
  ]);

  if (bookingsResult.status === 404 || bookingsResult.status === 400) notFound();

  const denied = bookingsResult.status === 403;
  const flight = flightResult.data;
  const bookings = bookingsResult.data;
  const failed = !bookingsResult.ok || !bookings || !flightResult.ok || !flight;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/moderator/airline">Airline desk</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/moderator/airline/flights">Flights &amp; bookings</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>
              {flightResult.data ? `${flightResult.data.flightNumber} manifest` : 'Manifest'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {failed || !flight || !bookings ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" weight="duotone" />
          <AlertTitle>
            {denied ? 'This flight belongs to another airline' : 'The manifest could not be loaded'}
          </AlertTitle>
          <AlertDescription>
            {denied
              ? 'You can only read bookings for your own airline. Return to your fleet to choose a flight.'
              : bookingsResult.error?.message ??
                flightResult.error?.message ??
                'Something went wrong while reading this flight. Refresh the page to try again.'}
          </AlertDescription>
        </Alert>
      ) : (
        <BookingsManifest flight={flight} initialBookings={bookings} />
      )}
    </div>
  );
}

import Link from 'next/link';
import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';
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
import { FleetManager } from '@/features/airline-moderator/fleet-manager';
import { loadFleetParams, normalizeFleetStatus } from '@/features/airline-moderator/fleet-search-params';
import { requireAirlineModerator } from '@/features/airline-moderator/server-auth';
import type {
  AirlineProfile,
  FlightStatus,
  OperatorFlightsResponse,
} from '@/features/airline-moderator/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Flights & bookings',
};

export default async function AirlineFlightsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const moderator = await requireAirlineModerator();
  if (!moderator) return null;

  const { status: rawStatus } = await loadFleetParams(searchParams);
  const status: FlightStatus | '' = normalizeFleetStatus(rawStatus);

  const [airlineResult, flightsResult] = await Promise.all([
    serverApiFetch<AirlineProfile>(`/api/airlines/${encodeURIComponent(moderator.providerId)}`),
    serverApiFetch<OperatorFlightsResponse>(
      `/api/flights?page=1${status ? `&status=${status}` : ''}`,
    ),
  ]);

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
            <BreadcrumbPage>Flights &amp; bookings</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold text-foreground">Flights &amp; bookings</h2>
        <p className="text-sm text-muted-foreground">
          Create and edit your schedule in airport local time, manage cabin prices and seats, and
          open any flight&apos;s passenger manifest.
        </p>
      </div>

      {!airlineResult.ok || !airlineResult.data || !flightsResult.ok || !flightsResult.data ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" weight="duotone" />
          <AlertTitle>Your fleet could not be loaded</AlertTitle>
          <AlertDescription>
            {airlineResult.error?.message ??
              flightsResult.error?.message ??
              'Something went wrong while reading your flights. Refresh the page to try again.'}
          </AlertDescription>
        </Alert>
      ) : (
        <FleetManager
          airline={airlineResult.data}
          initialFlights={flightsResult.data}
          initialStatus={status}
        />
      )}
    </div>
  );
}

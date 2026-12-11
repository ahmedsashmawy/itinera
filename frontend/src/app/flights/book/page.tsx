import type { Metadata } from 'next';
import Link from 'next/link';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr';
import { serverApiFetch, type ServerFetchResult } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { FlightBookWizard } from '@/features/flight-bookings/flight-book-wizard';
import type { FlightDetail } from '@/features/flight-bookings/types';
import { readBookInput, type RawSearchParams } from '@/features/flight-search/params';

export const metadata: Metadata = {
  title: 'Hold your seats',
  description:
    'Review the chosen flights, hold the seats for ten minutes, and add passenger and baggage details.',
};

/**
 * `FLT-22`, `FLT-19`, `FLT-21` — the booking route. The server resolves the
 * handoff ids into public flight details so the first paint already shows the
 * exact fare that will be held; the client wizard owns the hold and passengers.
 */
export default async function BookFlightPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;
  const input = readBookInput(raw);

  if (!input) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
        <h1 className="sr-only">Book a flight</h1>
        <EmptyState
          title="Choose a flight first"
          description="This page needs a flight and cabin from the search results. Start a search, pick your cabin, then continue to passengers."
          actionLabel="Search flights"
          actionHref="/flights"
          headingAs="h2"
        />
      </div>
    );
  }

  const [outboundResult, returnResult] = await Promise.all([
    serverApiFetch<FlightDetail>(`/api/flights/${input.outboundFlightId}`),
    input.returnFlightId
      ? serverApiFetch<FlightDetail>(`/api/flights/${input.returnFlightId}`)
      : Promise.resolve<ServerFetchResult<FlightDetail> | null>(null),
  ]);

  const returnFailed =
    Boolean(input.returnFlightId) && (!returnResult || !returnResult.ok || !returnResult.data);

  if (!outboundResult.ok || !outboundResult.data || returnFailed) {
    const message =
      outboundResult.error?.message ??
      returnResult?.error?.message ??
      'That flight is no longer available.';
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
        <h1 className="sr-only">Book a flight</h1>
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>We could not load that flight</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>{message}</span>
            <Button asChild variant="outline" size="sm" className="w-fit">
              <Link href={input.returnTo ?? '/flights'}>Back to the results</Link>
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance sm:text-4xl">
          Hold your seats
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Seats are held for ten minutes while you add passenger and baggage details. Nothing is
          charged until payment.
        </p>
      </header>

      <FlightBookWizard
        outbound={outboundResult.data}
        returnFlight={returnResult?.data ?? null}
        input={input}
      />
    </div>
  );
}

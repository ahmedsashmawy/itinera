import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AirplaneTiltIcon, WarningCircleIcon } from '@phosphor-icons/react/dist/ssr';
import { publicIsrFetchAll, serverApiFetch } from '@/lib/api/server';
import type { AirportRow } from '@/lib/api/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { FlightFilters } from '@/features/flight-search/flight-filters';
import { FlightResults } from '@/features/flight-search/flight-results';
import { FlightSearchBar } from '@/features/flight-search/flight-search-bar';
import {
  aliasRedirectQuery,
  buildSearchQuery,
  isCompleteSearch,
  priceRangeIssue,
  readSearchInput,
  type RawSearchParams,
} from '@/features/flight-search/params';
import type { FlightSearchResponse } from '@/features/flight-search/types';

export const metadata: Metadata = {
  title: 'Flight search',
  description:
    'Search scheduled flights by route, date and passenger count, then hold seats and add passengers.',
};

/**
 * `FLT-11`, `FLT-12`, `FLT-15`: SSR first paint of the search shell and its
 * results. `searchParams` drive the backend query, so the same URL is shareable
 * and the back button restores a search.
 */
export default async function FlightsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const raw = await searchParams;
  const canonical = aliasRedirectQuery(raw);
  if (canonical !== null) {
    redirect(`/flights?${canonical}`);
  }

  const input = readSearchInput(raw);
  const airports = await publicIsrFetchAll<AirportRow>('/api/airports');
  const airportsById: Record<string, { name: string }> = Object.fromEntries(
    airports.map((airport) => [airport._id, { name: airport.name }]),
  );

  const priceIssue = priceRangeIssue(input);
  const complete = isCompleteSearch(input);

  let result: FlightSearchResponse | null = null;
  let errorMessage: string | null = null;
  if (complete && !priceIssue) {
    const query = buildSearchQuery(input).toString();
    const response = await serverApiFetch<FlightSearchResponse>(`/api/flights/search?${query}`);
    if (response.ok && response.data) {
      result = response.data;
    } else {
      errorMessage = response.error?.message ?? 'Flight search is temporarily unavailable.';
    }
  }

  const searchKey = buildSearchQuery(input).toString();

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <AirplaneTiltIcon aria-hidden="true" weight="duotone" className="size-4 text-primary" />
          Flights
        </p>
        <h1 className="font-display text-3xl font-semibold text-foreground">
          Find your next flight
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Compare scheduled flights by price, duration or departure time. Fares are per
          passenger; infants pay 10% and take no seat.
        </p>
      </header>

      <FlightSearchBar key={`bar-${searchKey}`} airports={airports} initial={input} />

      {priceIssue && (
        <Alert variant="warning">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Check the price range</AlertTitle>
          <AlertDescription>{priceIssue}</AlertDescription>
        </Alert>
      )}

      {!complete ? (
        <EmptyState
          title="Where to next?"
          description="Choose a departure airport, an arrival airport and a departure date to see scheduled flights."
          headingAs="h2"
        />
      ) : priceIssue ? (
        <EmptyState
          title="Adjust your price range"
          description="The minimum price is above the maximum. Lower the minimum or raise the maximum, then apply the filter again."
          headingAs="h2"
        />
      ) : errorMessage ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Flight search failed</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>{errorMessage}</span>
            <Button asChild variant="outline" size="sm" className="w-fit">
              <Link href={`/flights?${searchKey}`}>Try again</Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : result ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="order-2 lg:order-1 lg:col-span-3">
            <FlightFilters
              key={`filters-${input.minPriceMinor ?? 'any'}-${input.maxPriceMinor ?? 'any'}`}
              initial={input}
              className="lg:sticky lg:top-20"
            />
          </aside>
          <div className="order-1 min-w-0 lg:order-2 lg:col-span-9">
            <FlightResults
              key={`results-${searchKey}`}
              input={input}
              outbound={result.data}
              outboundMeta={result.meta}
              returnFlights={result.returnData}
              returnMeta={result.returnMeta}
              airports={airportsById}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

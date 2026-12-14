import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { publicIsrFetchAll, serverApiFetch } from '@/lib/api/server';
import type { AirportRow } from '@/lib/api/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { FlightFilters, FlightFiltersDrawer } from '@/features/flight-search/flight-filters';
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
  const priceIssue = priceRangeIssue(input);
  const complete = isCompleteSearch(input);
  const searchKey = buildSearchQuery(input).toString();

  // The airports lookup and the search are independent, so start both before
  // awaiting to avoid a sequential SSR waterfall. Both helpers resolve to a
  // clean result on failure, so Promise.all cannot reject here.
  const airportsPromise = publicIsrFetchAll<AirportRow>('/api/airports');
  const responsePromise =
    complete && !priceIssue
      ? serverApiFetch<FlightSearchResponse>(`/api/flights/search?${searchKey}`)
      : null;
  const [airports, response] = await Promise.all([airportsPromise, responsePromise]);

  const airportsById: Record<string, { name: string }> = Object.fromEntries(
    airports.map((airport) => [airport._id, { name: airport.name }]),
  );

  let result: FlightSearchResponse | null = null;
  let errorMessage: string | null = null;
  if (response) {
    if (response.ok && response.data) {
      result = response.data;
    } else {
      errorMessage = response.error?.message ?? 'Flight search is temporarily unavailable.';
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance sm:text-4xl">
          Find your next flight
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Compare scheduled flights by price, duration or departure time. Fares are per
          passenger; infants pay 10% and take no seat.
        </p>
      </header>

      <FlightSearchBar key={`bar-${searchKey}`} initial={input} />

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
          <div className="order-1 lg:hidden">
            <FlightFiltersDrawer initial={input} />
          </div>
          <aside className="order-3 hidden lg:order-1 lg:col-span-3 lg:block">
            <FlightFilters
              key={`filters-${input.minPriceMinor ?? 'any'}-${input.maxPriceMinor ?? 'any'}`}
              initial={input}
              className="lg:sticky lg:top-20"
            />
          </aside>
          <div className="order-2 min-w-0 lg:order-2 lg:col-span-9">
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

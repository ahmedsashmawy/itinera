import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { EmptyState } from '@/components/shared/empty-state';
import { StaggerItem, StaggerList } from '@/components/shared/motion-primitives';
import { publicIsrFetchAll, serverApiFetch } from '@/lib/api/server';
import type { CityRow, CountryRow, PagedResponse } from '@/lib/api/types';
import { HotelResultCard } from '@/features/hotel-search/hotel-result-card';
import { HotelSearchForm } from '@/features/hotel-search/hotel-search-form';
import { HotelSearchPagination } from '@/features/hotel-search/hotel-search-pagination';
import {
  earliestTodayAnywhere,
  hasSearchIntent,
  hotelDetailHref,
  nightsBetween,
  normalizeCriteria,
  toBackendSearchQuery,
  validateHotelSearch,
  type HotelSearchCriteria,
  type HotelSearchResult,
} from '@/features/hotel-search/hotel-search-query';
import { loadHotelSearchParams } from '@/features/hotel-search/search-params';

/**
 * `/hotels` — dynamic SSR (HTL-11, HTL-12, GEN-04). Results depend on live room
 * inventory, so every request renders fresh; the search form is the only client island.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hotels',
  description: 'Search hotels with rooms free for your whole stay, filtered by nightly price and rating.',
};

/** Reference data changes rarely; cookie-free and cached for an hour. */
const REFERENCE_REVALIDATE_SECONDS = 3600;

function formatStay(checkIn: string, checkOut: string): string {
  const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `${fmt.format(new Date(`${checkIn}T00:00:00Z`))} – ${fmt.format(new Date(`${checkOut}T00:00:00Z`))}`;
}

function withoutFilters(criteria: HotelSearchCriteria): string {
  const params = new URLSearchParams();
  if (criteria.cityId) params.set('cityId', criteria.cityId);
  if (criteria.countryCode) params.set('countryCode', criteria.countryCode);
  if (criteria.checkIn) params.set('checkIn', criteria.checkIn);
  if (criteria.checkOut) params.set('checkOut', criteria.checkOut);
  params.set('guests', String(criteria.guests));
  params.set('rooms', String(criteria.rooms));
  return `/hotels?${params.toString()}`;
}

type SearchOutcome =
  | { kind: 'idle' }
  | { kind: 'invalid'; messages: string[] }
  | { kind: 'error'; message: string }
  | { kind: 'results'; page: PagedResponse<HotelSearchResult> };

async function runSearch(criteria: HotelSearchCriteria): Promise<SearchOutcome> {
  if (!hasSearchIntent(criteria)) return { kind: 'idle' };

  // Block a past check-in from a hand-edited URL before calling the backend.
  const errors = validateHotelSearch(criteria, earliestTodayAnywhere());
  const messages = Object.values(errors);
  if (messages.length > 0) return { kind: 'invalid', messages };

  const res = await serverApiFetch<PagedResponse<HotelSearchResult>>(
    `/api/hotels/search?${toBackendSearchQuery(criteria)}`,
  );
  if (!res.ok || !res.data) {
    const detail = res.error?.details?.find((d) => typeof d.issue === 'string');
    const message =
      res.status === 400 && detail
        ? `${detail.field ? `${detail.field} ` : ''}${detail.issue}`
        : (res.error?.message ?? 'Hotel search is unavailable right now.');
    return { kind: 'error', message };
  }
  return { kind: 'results', page: res.data };
}

export default async function HotelsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const criteria = normalizeCriteria(await loadHotelSearchParams(searchParams));

  const [countries, cities, outcome] = await Promise.all([
    publicIsrFetchAll<CountryRow>('/api/reference/countries', REFERENCE_REVALIDATE_SECONDS),
    publicIsrFetchAll<CityRow>('/api/reference/cities', REFERENCE_REVALIDATE_SECONDS),
    runSearch(criteria),
  ]);

  const cityNames = new Map(cities.map((city) => [city._id, city.name]));
  const countryNames = new Map(countries.map((country) => [country._id, country.name]));
  const destination = criteria.cityId
    ? (cityNames.get(criteria.cityId) ?? criteria.cityId)
    : criteria.countryCode
      ? (countryNames.get(criteria.countryCode) ?? criteria.countryCode)
      : '';
  const nights = nightsBetween(criteria.checkIn, criteria.checkOut);
  const hasFilters =
    criteria.minPriceMinor !== null || criteria.maxPriceMinor !== null || criteria.minRating !== null;
  const formKey = toBackendSearchQuery(criteria);

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex max-w-2xl flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground text-balance sm:text-4xl">
          Find a place to stay
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Every hotel listed has enough rooms available for your whole group on every night of your stay.
        </p>
      </header>

      <HotelSearchForm key={formKey} initial={criteria} countries={countries} cities={cities} />

      <section aria-labelledby="hotel-results-heading" className="flex flex-col gap-5">
        {outcome.kind === 'idle' && (
          <>
            <h2 id="hotel-results-heading" className="sr-only">
              Results
            </h2>
            <EmptyState
              headingAs="h3"
              title="Where are you headed?"
              description="Choose a city or a country and your stay dates to see hotels with rooms free for every night."
            />
          </>
        )}

        {outcome.kind === 'invalid' && (
          <>
            <h2 id="hotel-results-heading" className="sr-only">
              Results
            </h2>
            <Alert variant="warning" role="status">
              <WarningCircleIcon aria-hidden="true" />
              <AlertTitle>Finish your search to see hotels</AlertTitle>
              <AlertDescription>
                <ul className="mt-1 list-disc pl-4">
                  {outcome.messages.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          </>
        )}

        {outcome.kind === 'error' && (
          <>
            <h2 id="hotel-results-heading" className="sr-only">
              Results
            </h2>
            <Alert variant="destructive">
              <WarningCircleIcon aria-hidden="true" />
              <AlertTitle>We couldn&apos;t run this search</AlertTitle>
              <AlertDescription>{outcome.message}</AlertDescription>
            </Alert>
          </>
        )}

        {outcome.kind === 'results' && (
          <>
            <div className="flex flex-col gap-1">
              <h2 id="hotel-results-heading" className="font-display text-xl font-semibold text-foreground">
                {outcome.page.meta.total === 0
                  ? `No stays in ${destination}`
                  : `${outcome.page.meta.total} ${outcome.page.meta.total === 1 ? 'stay' : 'stays'} in ${destination}`}
              </h2>
              <p className="text-sm text-muted-foreground">
                <span className="font-mono tabular-nums">{formatStay(criteria.checkIn!, criteria.checkOut!)}</span>
                {' · '}
                {nights} {nights === 1 ? 'night' : 'nights'} · {criteria.guests}{' '}
                {criteria.guests === 1 ? 'guest' : 'guests'} · {criteria.rooms}{' '}
                {criteria.rooms === 1 ? 'room' : 'rooms'}
              </p>
            </div>

            {outcome.page.data.length === 0 ? (
              <EmptyState
                headingAs="h3"
                title="No hotels match this search"
                description={
                  hasFilters
                    ? 'No hotel fits these price or rating limits for your dates. Widen the limits or clear them.'
                    : 'No hotel here has enough rooms free for every night of this stay. Try other dates, fewer rooms, or a nearby city.'
                }
                actionLabel={hasFilters ? 'Clear price & rating limits' : undefined}
                actionHref={hasFilters ? withoutFilters(criteria) : undefined}
              />
            ) : (
              <StaggerList className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {outcome.page.data.map((hotel) => (
                  <StaggerItem key={hotel.id} className="min-w-0">
                    <HotelResultCard
                      hotel={hotel}
                      href={hotelDetailHref(hotel.id, criteria)}
                      cityName={cityNames.get(hotel.cityId) ?? hotel.cityId}
                      countryName={countryNames.get(hotel.countryCode) ?? hotel.countryCode}
                      nights={nights}
                    />
                  </StaggerItem>
                ))}
              </StaggerList>
            )}

            <HotelSearchPagination meta={outcome.page.meta} />
          </>
        )}
      </section>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass as CompassIcon, Route as PathIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import type { CountryRow } from '@/lib/api/types';
import { serverApiFetch } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { StaggerItem, StaggerList } from '@/components/shared/motion-primitives';
import { ExplorePagination } from '@/features/itineraries/components/explore-pagination';
import { ExploreSearchForm } from '@/features/itineraries/components/explore-search-form';
import { PublicItineraryCard } from '@/features/itineraries/components/public-itinerary-card';
import {
  exploreHref,
  parseExploreFilters,
  publicSearchPath,
  type ExploreFilters,
  type ExploreSearchParams,
} from '@/features/itineraries/explore-filters';
import { loadCities, loadCountries } from '@/features/itineraries/server-data';
import type { ItineraryListPage } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Explore itineraries',
  description:
    'Browse public day-by-day travel plans from other travelers, then clone one into your own workspace.',
};

/**
 * ITN-21: public explore search. The page is rendered per request because every
 * filter lives in the URL; reference collections still come from the cached,
 * cookie-free loaders.
 */
export default async function ExploreItinerariesPage({
  searchParams,
}: {
  searchParams: Promise<ExploreSearchParams>;
}) {
  const { filters, durationError } = parseExploreFilters(await searchParams);

  const [countries, cities, result] = await Promise.all([
    loadCountries(),
    loadCities(),
    durationError
      ? Promise.resolve(null)
      : serverApiFetch<ItineraryListPage>(publicSearchPath(filters)),
  ]);

  const hasFilters = Boolean(
    filters.search ||
      filters.country ||
      filters.city ||
      filters.minDays !== undefined ||
      filters.maxDays !== undefined,
  );

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 font-display text-3xl font-semibold text-foreground">
            <CompassIcon className="size-7 text-primary" aria-hidden="true" />
            Explore itineraries
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Public plans from travelers, with cities, activities and costs. Clone a plan
            to make an independent private copy you can edit.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/itineraries/new">
            <PathIcon data-icon="inline-start" aria-hidden="true" />
            Plan your own
          </Link>
        </Button>
      </div>

      <ExploreSearchForm
        key={publicSearchPath(filters)}
        initial={filters}
        countries={countries}
        cities={cities}
        durationError={durationError}
      />

      {result && !result.ok && (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <WarningIcon aria-hidden="true" />
            <AlertTitle>Public itineraries could not load</AlertTitle>
            <AlertDescription>
              {result.error?.message ?? 'The backend did not answer. Try again in a moment.'}
            </AlertDescription>
          </Alert>
          <Button asChild variant="outline" size="sm" className="self-start">
            <Link href={exploreHref(filters)}>Try again</Link>
          </Button>
        </div>
      )}

      {result?.ok && result.data && (
        <ExploreResults
          page={result.data}
          countries={countries}
          filters={filters}
          hasFilters={hasFilters}
        />
      )}
    </div>
  );
}

function ExploreResults({
  page: { data, meta },
  countries,
  filters,
  hasFilters,
}: {
  page: ItineraryListPage;
  countries: CountryRow[];
  filters: ExploreFilters;
  hasFilters: boolean;
}) {
  if (meta.total === 0) {
    return (
      <EmptyState
        title={hasFilters ? 'No public plans match those filters' : 'No public plans yet'}
        description={
          hasFilters
            ? 'Try a shorter keyword, another country, or a wider day range.'
            : 'When travelers publish a plan it appears here for anyone to explore and clone.'
        }
        actionLabel={hasFilters ? 'Clear filters' : undefined}
        actionHref={hasFilters ? '/itineraries/explore' : undefined}
        icon={<CompassIcon className="size-5" aria-hidden="true" />}
      />
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <EmptyState
          title="No plans on this page"
          description="The results changed after you started browsing. Head back to the first page to see what is available now."
          actionLabel="Back to the first page"
          actionHref={exploreHref(filters, 1)}
          icon={<CompassIcon className="size-5" aria-hidden="true" />}
        />
        <ExplorePagination meta={meta} filters={filters} />
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {meta.total} public {meta.total === 1 ? 'plan' : 'plans'}
          {hasFilters ? (meta.total === 1 ? ' matches your filters' : ' match your filters') : ' to explore'}
        </p>
      </div>

      <StaggerList className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {data.map((itinerary) => (
          <StaggerItem key={itinerary._id} className="min-w-0">
            <PublicItineraryCard itinerary={itinerary} countries={countries} />
          </StaggerItem>
        ))}
      </StaggerList>

      <ExplorePagination meta={meta} filters={filters} />
    </>
  );
}

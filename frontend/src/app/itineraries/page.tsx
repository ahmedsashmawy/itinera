import type { Metadata } from 'next';
import Link from 'next/link';
import { Route as PathIcon, Plus as PlusIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import { serverApiFetch } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { StaggerItem, StaggerList } from '@/components/shared/motion-primitives';
import { ItineraryCard } from '@/features/itineraries/components/itinerary-card';
import { ItineraryPagination } from '@/features/itineraries/components/itinerary-pagination';
import { loadCountries, requireItineraryUser } from '@/features/itineraries/server-data';
import type { ItineraryListPage } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My itineraries',
};

function parsePage(value?: string): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export default async function ItinerariesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const nextPath = page > 1 ? `/itineraries?page=${page}` : '/itineraries';

  await requireItineraryUser(nextPath);
  const [list, countries] = await Promise.all([
    serverApiFetch<ItineraryListPage>(`/api/itineraries?page=${page}`),
    loadCountries(),
  ]);

  if (!list.ok || !list.data) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-semibold text-foreground">My itineraries</h1>
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>Itineraries could not load</AlertTitle>
          <AlertDescription>
            {list.error?.message ?? 'The backend did not answer. Try again in a moment.'}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href="/itineraries">Try again</Link>
        </Button>
      </div>
    );
  }

  const { data, meta } = list.data;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-semibold text-foreground">My itineraries</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Day-by-day plans with live FX budgets, photos and confirmed bookings. Public plans can
            be cloned by other travelers.
          </p>
        </div>
        <Button asChild>
          <Link href="/itineraries/new">
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            New itinerary
          </Link>
        </Button>
      </div>

      {meta.total === 0 ? (
        <EmptyState
          title="No itineraries yet"
          description="Start with a title, a start date and the countries on your route. You can add days, activities and budgets right after."
          actionLabel="Create your first itinerary"
          actionHref="/itineraries/new"
          icon={<PathIcon className="size-5" aria-hidden="true" />}
        />
      ) : data.length === 0 && page > 1 ? (
        <div className="flex flex-col gap-4">
          <EmptyState
            title="No itineraries on this page"
            description="The last plan here was removed or moved after an edit. Head back to the first page to keep going."
            actionLabel="Back to my itineraries"
            actionHref="/itineraries"
            icon={<PathIcon className="size-5" aria-hidden="true" />}
          />
          <ItineraryPagination meta={meta} basePath="/itineraries" />
        </div>
      ) : (
        <>
          <StaggerList className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((itinerary) => (
              <StaggerItem key={itinerary._id} className="min-w-0">
                <ItineraryCard itinerary={itinerary} countries={countries} />
              </StaggerItem>
            ))}
          </StaggerList>
          <ItineraryPagination meta={meta} basePath="/itineraries" />
        </>
      )}
    </div>
  );
}

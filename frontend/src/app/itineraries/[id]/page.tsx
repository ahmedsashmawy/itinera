import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { WarningIcon } from '@phosphor-icons/react/dist/ssr';
import { serverApiFetch } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BudgetSection } from '@/features/itineraries/components/budget-section';
import { CityGroupTimeline } from '@/features/itineraries/components/city-group-timeline';
import { ItineraryDayView } from '@/features/itineraries/components/itinerary-day-view';
import { ItineraryHeader } from '@/features/itineraries/components/itinerary-header';
import { loadPageReferences, requireItineraryUser } from '@/features/itineraries/server-data';
import type { Itinerary } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Itinerary',
};

export default async function ItineraryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [, detail, references] = await Promise.all([
    requireItineraryUser(`/itineraries/${id}`),
    serverApiFetch<Itinerary>(`/api/itineraries/${encodeURIComponent(id)}`),
    loadPageReferences(),
  ]);

  if (detail.status === 404) {
    notFound();
  }

  if (!detail.ok || !detail.data) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10 sm:px-6 lg:px-8">
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>Itinerary could not load</AlertTitle>
          <AlertDescription>
            {detail.error?.message ?? 'The backend did not answer. Try again in a moment.'}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href="/itineraries">Back to my itineraries</Link>
        </Button>
      </div>
    );
  }

  const itinerary = detail.data;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <ItineraryHeader itinerary={itinerary} countries={references.countries} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="font-display text-lg font-semibold text-foreground">Timetable</h2>
          <ItineraryDayView
            days={itinerary.days}
            groups={itinerary.cityGroups}
            transports={itinerary.transportCosts}
            cities={references.cities}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6">
          <CityGroupTimeline groups={itinerary.cityGroups} cities={references.cities} />
          <BudgetSection
            itineraryId={itinerary._id}
            initialTotals={itinerary.totals}
            currencies={references.currencies}
          />
        </aside>
      </div>
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TriangleAlert as WarningIcon } from 'lucide-react';
import { serverApiFetch } from '@/lib/api/server';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BudgetSection } from '@/features/itineraries/components/budget-section';
import { CityGroupTimeline } from '@/features/itineraries/components/city-group-timeline';
import { DisplayCurrencyProvider } from '@/features/itineraries/components/display-currency';
import { ItineraryDayView } from '@/features/itineraries/components/itinerary-day-view';
import { ItineraryHeader } from '@/features/itineraries/components/itinerary-header';
import { loadPageReferences, requireItineraryUser } from '@/features/itineraries/server-data';
import type { Itinerary } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return { title: 'Itinerary not found' };
  const result = await serverApiFetch<Itinerary>(`/api/itineraries/${encodeURIComponent(id)}`);
  if (!result.ok || !result.data) return { title: 'Itinerary' };
  return { title: result.data.title };
}

export default async function ItineraryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ display?: string }>;
}) {
  const { id } = await params;
  const { display: displayParam } = await searchParams;
  const displayCurrency =
    typeof displayParam === 'string' && /^[A-Za-z]{3}$/.test(displayParam)
      ? displayParam.toUpperCase()
      : undefined;

  const query = displayCurrency ? `?display=${displayCurrency}` : '';
  await requireItineraryUser(`/itineraries/${id}${query}`);

  // A malformed ObjectId is a 404, not a backend 400 page.
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    notFound();
  }

  const detailPath = `/api/itineraries/${encodeURIComponent(id)}${query}`;
  const [detail, references] = await Promise.all([
    serverApiFetch<Itinerary>(detailPath),
    loadPageReferences(),
  ]);

  if (detail.status === 404 || (detail.status === 400 && !displayCurrency)) {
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
    <DisplayCurrencyProvider initialCurrency={itinerary.totals.displayCurrency}>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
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

          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24">
            <CityGroupTimeline groups={itinerary.cityGroups} cities={references.cities} />
            <BudgetSection
              itineraryId={itinerary._id}
              initialItinerary={itinerary}
              currencies={references.currencies}
            />
          </aside>
        </div>
      </div>
    </DisplayCurrencyProvider>
  );
}

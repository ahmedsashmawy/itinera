import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CalendarDays as CalendarDotsIcon,
  ChevronLeft as CaretLeftIcon,
  Globe as GlobeHemisphereWestIcon,
  MapPin as MapPinIcon,
  CircleUserRound as UserCircleIcon,
} from 'lucide-react';
import { publicIsrFetch } from '@/lib/api/server';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format/money';
import { CityGroupTimeline } from '@/features/itineraries/components/city-group-timeline';
import { CloneItineraryButton } from '@/features/itineraries/components/clone-itinerary-button';
import { ItineraryDayView } from '@/features/itineraries/components/itinerary-day-view';
import { PublicBudgetPanel } from '@/features/itineraries/components/public-budget-panel';
import { PublicShareActions } from '@/features/itineraries/components/public-share-actions';
import { formatCalendarDate } from '@/features/itineraries/dates';
import { loadPageReferences } from '@/features/itineraries/server-data';
import type { Itinerary } from '@/features/itineraries/types';

/**
 * ITN-21: cookie-free ISR public plan. The page itself must never read cookies,
 * headers or authenticated data; the clone/favourite/report/FX islands do that
 * from the browser. `revalidate = 60` keeps the shared HTML fresh.
 */
export const revalidate = 60;

/**
 * ISR keeps the shell static while every concrete plan is generated on demand
 * and cached for 60 seconds; there is no build-time plan list to pre-render.
 */
export function generateStaticParams() {
  return [];
}

const OBJECT_ID = /^[a-f\d]{24}$/i;

function itineraryPath(id: string): string {
  return `/api/itineraries/public/${encodeURIComponent(id)}`;
}

function fetchPublicItinerary(id: string): Promise<Itinerary | null> {
  return publicIsrFetch<Itinerary>(itineraryPath(id), 60);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return { title: 'Itinerary not found' };

  const itinerary = await fetchPublicItinerary(id);
  if (!itinerary) return { title: 'Public itinerary' };

  return {
    title: itinerary.title,
    description: `${itinerary.author?.name ?? 'A traveler'} shared a ${itinerary.days.length}-day itinerary. Explore the route and clone it into your own plans.`,
  };
}

export default async function PublicItineraryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!OBJECT_ID.test(id)) notFound();

  const [itinerary, references] = await Promise.all([
    fetchPublicItinerary(id),
    loadPageReferences(),
  ]);

  // A private, hidden or deleted plan is a 404, exactly like the backend.
  if (!itinerary) notFound();

  const cityCount = new Set(itinerary.days.map((day) => day.cityId)).size;

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
        <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
          <Link href="/itineraries/explore">
            <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
            Explore public itineraries
          </Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
              {itinerary.title}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <UserCircleIcon className="size-3.5" aria-hidden="true" />
                {itinerary.author?.name ?? 'Traveler'}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDotsIcon className="size-3.5" aria-hidden="true" />
                Starts{' '}
                {formatCalendarDate(itinerary.startDate, {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <span className="flex items-center gap-1">
                <MapPinIcon className="size-3.5" aria-hidden="true" />
                {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'} ·{' '}
                {cityCount} {cityCount === 1 ? 'city' : 'cities'}
              </span>
              {itinerary.sourceAuthorName && (
                <span>Cloned from {itinerary.sourceAuthorName}</span>
              )}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant="confirmed">
              <GlobeHemisphereWestIcon className="size-3" aria-hidden="true" />
              Public
            </Badge>
            <span className="font-mono text-sm tabular-nums text-foreground">
              {formatMoney(itinerary.totals.grandTotalMinor, itinerary.totals.displayCurrency)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {itinerary.countries.map((code) => (
            <Badge key={code} variant="outline">
              {references.countries.find((country) => country._id === code)?.name ?? code}
            </Badge>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="max-w-md text-xs text-muted-foreground">
            Cloning creates a private copy you own. The original author is credited and the
            publish setting stays yours to change.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <CloneItineraryButton itineraryId={itinerary._id} />
            <PublicShareActions itineraryId={itinerary._id} />
          </div>
        </div>
      </header>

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
          <PublicBudgetPanel
            itineraryId={itinerary._id}
            initialTotals={itinerary.totals}
            currencies={references.currencies}
          />
        </aside>
      </div>
    </div>
  );
}

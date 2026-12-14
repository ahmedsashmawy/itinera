import Link from 'next/link';
import {
  CalendarDays as CalendarDotsIcon,
  ChevronLeft as CaretLeftIcon,
  Globe as GlobeHemisphereWestIcon,
  Lock as LockIcon,
  Pencil as PencilSimpleIcon,
  CircleUserRound as UserCircleIcon,
} from 'lucide-react';
import type { CountryRow } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCalendarDate } from '../dates';
import type { Itinerary } from '../types';
import { ItineraryActions } from './itinerary-actions';

function countryName(countries: CountryRow[], code: string): string {
  return countries.find((country) => country._id === code)?.name ?? code;
}

/**
 * ITN-03: the server-rendered detail shell. Only visibility, export and delete
 * are client islands, so the plan itself stays in the SSR payload.
 */
export function ItineraryHeader({
  itinerary,
  countries,
}: {
  itinerary: Itinerary;
  countries: CountryRow[];
}) {
  const isPublic = itinerary.visibility === 'public';
  const cityCount = new Set(itinerary.days.map((day) => day.cityId)).size;

  return (
    <header className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
        <Link href="/itineraries">
          <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
          My itineraries
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h1 className="font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
            {itinerary.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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
              <UserCircleIcon className="size-3.5" aria-hidden="true" />
              {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'} ·{' '}
              {cityCount} {cityCount === 1 ? 'city' : 'cities'}
            </span>
            {itinerary.sourceAuthorName && (
              <span>Cloned from {itinerary.sourceAuthorName}</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isPublic ? 'confirmed' : 'secondary'}>
            {isPublic ? (
              <GlobeHemisphereWestIcon className="size-3" aria-hidden="true" />
            ) : (
              <LockIcon className="size-3" aria-hidden="true" />
            )}
            {isPublic ? 'Public' : 'Private'}
          </Badge>
          <Button asChild variant="outline" size="sm">
            <Link href={`/itineraries/${itinerary._id}/edit`}>
              <PencilSimpleIcon data-icon="inline-start" aria-hidden="true" />
              Edit
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {itinerary.countries.map((code) => (
          <Badge key={code} variant="outline">
            {countryName(countries, code)}
          </Badge>
        ))}
      </div>

      <ItineraryActions
        itineraryId={itinerary._id}
        title={itinerary.title}
        visibility={itinerary.visibility}
      />
    </header>
  );
}

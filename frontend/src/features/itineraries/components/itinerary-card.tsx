import Link from 'next/link';
import {
  CalendarDays as CalendarDotsIcon,
  Globe as GlobeHemisphereWestIcon,
  Lock as LockIcon,
  MapPin as MapPinIcon,
} from 'lucide-react';
import type { CountryRow } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format/money';
import { formatCalendarDate, isIsoDate } from '../dates';
import type { Itinerary } from '../types';
import { DeleteItineraryButton } from './delete-itinerary-button';

export function countryName(countries: CountryRow[], code: string): string {
  return countries.find((country) => country._id === code)?.name ?? code;
}

/**
 * ITN-03: one row per itinerary — title, countries, start date, days and
 * visibility, with the delete confirmation (GEN-03) kept beside the open link.
 */
export function ItineraryCard({
  itinerary,
  countries,
}: {
  itinerary: Itinerary;
  countries: CountryRow[];
}) {
  const isPublic = itinerary.visibility === 'public';
  const cityCount = new Set((itinerary.days ?? []).map((day) => day.cityId)).size;
  const updatedDate = itinerary.updatedAt?.slice(0, 10);

  return (
    <article className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 [transition-timing-function:var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-input [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--shadow-lift)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Link
            href={`/itineraries/${itinerary._id}`}
            className="font-display text-lg font-semibold leading-snug text-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            {itinerary.title}
          </Link>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarDotsIcon className="size-3.5" aria-hidden="true" />
              Starts{' '}
              {formatCalendarDate(itinerary.startDate, {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span className="flex items-center gap-1">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'} · {cityCount}{' '}
              {cityCount === 1 ? 'city' : 'cities'}
            </span>
            {updatedDate && isIsoDate(updatedDate) && (
              <span className="font-mono tabular-nums">
                Updated {formatCalendarDate(updatedDate)}
              </span>
            )}
          </p>
        </div>
        <Badge variant={isPublic ? 'confirmed' : 'secondary'}>
          {isPublic ? (
            <GlobeHemisphereWestIcon className="size-3" aria-hidden="true" />
          ) : (
            <LockIcon className="size-3" aria-hidden="true" />
          )}
          {isPublic ? 'Public' : 'Private'}
        </Badge>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {itinerary.countries.map((code) => (
          <Badge key={code} variant="outline">
            {countryName(countries, code)}
          </Badge>
        ))}
        {itinerary.sourceAuthorName && (
          <span className="text-xs text-muted-foreground">
            Cloned from {itinerary.sourceAuthorName}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="flex items-baseline gap-1.5">
          <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {formatMoney(itinerary.totals.grandTotalMinor, itinerary.totals.displayCurrency)}
          </span>
          <span className="text-xs text-muted-foreground">
            {itinerary.totals.conversionAvailable
              ? 'total budget'
              : 'total budget · rates unavailable'}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="outline" size="sm">
            <Link href={`/itineraries/${itinerary._id}`}>Open itinerary</Link>
          </Button>
          <DeleteItineraryButton
            itineraryId={itinerary._id}
            title={itinerary.title}
            size="icon"
            variant="ghost"
          />
        </div>
      </div>
    </article>
  );
}

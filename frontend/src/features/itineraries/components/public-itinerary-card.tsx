import Link from 'next/link';
import {
  ArrowRightIcon,
  CalendarDotsIcon,
  GlobeHemisphereWestIcon,
  MapPinIcon,
  UserCircleIcon,
} from '@phosphor-icons/react/dist/ssr';
import type { CountryRow } from '@/lib/api/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format/money';
import { formatCalendarDate } from '../dates';
import type { Itinerary } from '../types';

function countryName(countries: CountryRow[], code: string): string {
  return countries.find((country) => country._id === code)?.name ?? code;
}

/**
 * ITN-21: one public plan on the explore grid. Everything shown comes from the
 * backend public search response, including the author attribution.
 */
export function PublicItineraryCard({
  itinerary,
  countries,
}: {
  itinerary: Itinerary;
  countries: CountryRow[];
}) {
  const cityCount = new Set(itinerary.days.map((day) => day.cityId)).size;
  const href = `/itineraries/public/${itinerary._id}`;

  return (
    <article className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-colors hover:border-primary/40 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="font-display text-lg font-semibold leading-snug">
            <Link
              href={href}
              className="text-foreground underline-offset-4 hover:text-primary hover:underline"
            >
              {itinerary.title}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <UserCircleIcon className="size-3.5" aria-hidden="true" />
              {itinerary.author?.name ?? 'Traveller'}
            </span>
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
              {itinerary.days.length} {itinerary.days.length === 1 ? 'day' : 'days'} ·{' '}
              {cityCount} {cityCount === 1 ? 'city' : 'cities'}
            </span>
          </p>
        </div>
        <Badge variant="confirmed">
          <GlobeHemisphereWestIcon className="size-3" aria-hidden="true" />
          Public
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {itinerary.countries.map((code) => (
          <Badge key={code} variant="outline">
            {countryName(countries, code)}
          </Badge>
        ))}
      </div>

      {itinerary.sourceAuthorName && (
        <p className="text-xs text-muted-foreground">
          Cloned from {itinerary.sourceAuthorName}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="flex flex-col">
          <span className="text-xs text-muted-foreground">Plan total</span>
          <span className="font-mono text-sm tabular-nums text-foreground">
            {formatMoney(itinerary.totals.grandTotalMinor, itinerary.totals.displayCurrency)}
          </span>
        </span>
        <Button asChild variant="outline" size="sm">
          <Link href={href}>
            View itinerary
            <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}

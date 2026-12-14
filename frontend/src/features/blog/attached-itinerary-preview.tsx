import Link from 'next/link';
import { ArrowRight as ArrowRightIcon, Map as MapTrifoldIcon } from 'lucide-react';
import { publicIsrFetch } from '@/lib/api/server';
import { formatInTimeZone } from '@/lib/format/dates';

interface ItineraryPreview {
  _id: string;
  title: string;
  countries: string[];
  startDate: string;
  visibility: 'private' | 'public';
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

export async function AttachedItineraryPreview({ id }: { id: string }) {
  const itinerary = await publicIsrFetch<ItineraryPreview>(
    `/api/itineraries/public/${encodeURIComponent(id)}`,
  );
  if (itinerary?._id !== id || itinerary.visibility !== 'public') return null;

  return (
    <section
      aria-labelledby="attached-itinerary-heading"
      className="space-y-2 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <h2 id="attached-itinerary-heading" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <MapTrifoldIcon aria-hidden="true" /> Attached itinerary
      </h2>
      <Link
        href={`/itineraries/public/${encodeURIComponent(itinerary._id)}`}
        className="inline-flex min-h-10 items-center gap-2 wrap-anywhere font-display text-2xl font-semibold text-primary underline-offset-4 hover:underline"
      >
        {itinerary.title}
        <ArrowRightIcon aria-hidden="true" className="shrink-0 text-base" />
      </Link>
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {itinerary.countries.length > 0 && (
          <span>{itinerary.countries.map((code) => countryNames.of(code) ?? code).join(', ')}</span>
        )}
        {itinerary.startDate && (
          <span>
            Starts <time dateTime={itinerary.startDate}>{formatInTimeZone(itinerary.startDate, 'UTC', 'date')}</time>
          </span>
        )}
      </p>
    </section>
  );
}

'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Building2 as BuildingsIcon,
  CalendarDays as CalendarDotsIcon,
  EyeOff as EyeSlashIcon,
  MapPin as MapPinIcon,
  Map as MapTrifoldIcon,
  Star as StarIcon,
} from 'lucide-react';
import { TrashIcon } from '@/components/icons/trash-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { countryName, humanizeCityId, normalizeMediaUrl } from '@/features/hotels/hotel-format';
import { formatCalendarDate } from '@/features/itineraries/dates';
import type {
  FavouriteHotelSummary,
  FavouriteItinerarySummary,
  FavouriteView,
} from './types';

export interface FavouriteCardProps {
  favourite: FavouriteView;
  removing?: boolean;
  onRemove: (favourite: FavouriteView) => void;
}

/** Saved-on date in UTC so the server render and the browser agree. */
export function formatSavedDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function favouriteHref(favourite: Pick<FavouriteView, 'targetType' | 'targetId'>): string {
  const id = encodeURIComponent(favourite.targetId);
  return favourite.targetType === 'hotel' ? `/hotels/${id}` : `/itineraries/public/${id}`;
}

/** Plain-language title for the remove dialog and the unavailable card. */
export function favouriteLabel(favourite: FavouriteView): string {
  if (!favourite.target) {
    return favourite.targetType === 'hotel' ? 'Unavailable hotel' : 'Unavailable itinerary';
  }
  return favourite.targetType === 'hotel'
    ? (favourite.target as FavouriteHotelSummary).name || 'Saved hotel'
    : (favourite.target as FavouriteItinerarySummary).title || 'Saved itinerary';
}

function RemoveButton({
  favourite,
  removing,
  onRemove,
}: Pick<FavouriteCardProps, 'favourite' | 'removing' | 'onRemove'>) {
  const { ref, triggerProps } = useIconTrigger();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={removing}
      onClick={() => onRemove(favourite)}
      {...triggerProps}
    >
      <TrashIcon ref={ref} duration={0.8} size={16} aria-hidden="true" />
      {removing ? 'Removing…' : 'Remove'}
      <span className="sr-only"> {favouriteLabel(favourite)} from favourites</span>
    </Button>
  );
}

function CardFrame({ children }: { children: ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
      {children}
    </li>
  );
}

function SavedOn({ createdAt }: { createdAt: string }) {
  const label = formatSavedDate(createdAt);
  return label ? <span className="text-xs text-muted-foreground">Saved {label}</span> : null;
}

function UnavailableCard({ favourite, removing, onRemove }: FavouriteCardProps) {
  const isHotel = favourite.targetType === 'hotel';
  return (
    <CardFrame>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground">
            <EyeSlashIcon aria-hidden="true" className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="font-display text-base font-semibold text-foreground">
              {isHotel ? 'This hotel is no longer available' : 'This itinerary is no longer public'}
            </h3>
            <p className="text-sm text-muted-foreground">
              {isHotel
                ? 'The hotel was deactivated or removed, so it can no longer be opened or booked.'
                : 'The author made it private, or it was hidden or removed, so it can no longer be opened.'}
            </p>
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <SavedOn createdAt={favourite.createdAt} />
          <RemoveButton favourite={favourite} removing={removing} onRemove={onRemove} />
        </div>
      </div>
    </CardFrame>
  );
}

function HotelCard({
  favourite,
  hotel,
  removing,
  onRemove,
}: FavouriteCardProps & { hotel: FavouriteHotelSummary }) {
  const photo = normalizeMediaUrl(hotel.photo);
  const place = [humanizeCityId(hotel.cityId), countryName(hotel.countryCode)]
    .filter(Boolean)
    .join(', ');

  return (
    <CardFrame>
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-xl bg-surface-subtle">
        {photo ? (
          <Image
            src={photo}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-primary">
            <BuildingsIcon aria-hidden="true" className="size-10 opacity-70" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Badge variant="outline" className="self-start">
            Hotel
          </Badge>
          <h3 className="font-display text-lg font-semibold leading-snug text-foreground text-balance">
            <Link
              href={favouriteHref(favourite)}
              className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {hotel.name || 'Saved hotel'}
            </Link>
          </h3>
          {place ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{place}</span>
            </p>
          ) : null}
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {hotel.starClass > 0 ? <span>{hotel.starClass}-star hotel</span> : null}
          {hotel.ratingAvg > 0 ? (
            <span className="inline-flex items-center gap-1 text-foreground">
              <StarIcon aria-hidden="true" fill="currentColor" className="size-4 text-accent" />
              <span className="font-mono tabular-nums">{hotel.ratingAvg.toFixed(1)}</span>
              <span className="text-muted-foreground">out of 5</span>
            </span>
          ) : (
            <span>No ratings yet</span>
          )}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <SavedOn createdAt={favourite.createdAt} />
          <RemoveButton favourite={favourite} removing={removing} onRemove={onRemove} />
        </div>
      </div>
    </CardFrame>
  );
}

function ItineraryCard({
  favourite,
  itinerary,
  removing,
  onRemove,
}: FavouriteCardProps & { itinerary: FavouriteItinerarySummary }) {
  const countries = itinerary.countries.map((code) => countryName(code)).join(', ');
  return (
    <CardFrame>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Badge variant="outline" className="self-start">
            Itinerary
          </Badge>
          <h3 className="font-display text-lg font-semibold leading-snug text-foreground text-balance">
            <Link
              href={favouriteHref(favourite)}
              className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {itinerary.title || 'Saved itinerary'}
            </Link>
          </h3>
          {countries ? (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapTrifoldIcon aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{countries}</span>
            </p>
          ) : null}
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {itinerary.startDate ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDotsIcon aria-hidden="true" className="size-4" />
              Starts{' '}
              {formatCalendarDate(itinerary.startDate, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          ) : null}
          <span>
            <span className="font-mono tabular-nums">{itinerary.dayCount}</span>{' '}
            {itinerary.dayCount === 1 ? 'day' : 'days'}
          </span>
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <SavedOn createdAt={favourite.createdAt} />
          <RemoveButton favourite={favourite} removing={removing} onRemove={onRemove} />
        </div>
      </div>
    </CardFrame>
  );
}

/** One saved hotel or itinerary; `target === null` renders an "unavailable" card with Remove. */
export function FavouriteCard(props: FavouriteCardProps) {
  const { favourite } = props;
  if (!favourite.target) return <UnavailableCard {...props} />;
  if (favourite.targetType === 'hotel') {
    return <HotelCard {...props} hotel={favourite.target as FavouriteHotelSummary} />;
  }
  return <ItineraryCard {...props} itinerary={favourite.target as FavouriteItinerarySummary} />;
}

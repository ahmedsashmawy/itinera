import Image from 'next/image';
import Link from 'next/link';
import { ArrowRightIcon, BedIcon, BuildingsIcon, MapPinIcon, StarIcon } from '@phosphor-icons/react/dist/ssr';
import { formatMoney } from '@/lib/format/money';
import { PLATFORM_CURRENCY, normalizeUploadUrl, type HotelSearchResult } from './hotel-search-query';

export interface HotelResultCardProps {
  hotel: HotelSearchResult;
  href: string;
  cityName: string;
  countryName: string;
  nights: number;
}

/**
 * One `/hotels` result. The whole card is a single link to `/hotels/[id]`
 * carrying the stay (dates, guests, rooms) so the detail page loads live rooms.
 */
export function HotelResultCard({ hotel, href, cityName, countryName, nights }: HotelResultCardProps) {
  const photo = normalizeUploadUrl(hotel.photo);
  const rated = hotel.ratingCount > 0;

  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-[box-shadow,border-color,transform] duration-200 [transition-timing-function:var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 [@media(hover:hover)_and_(pointer:fine)]:hover:border-input [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-subtle">
        {photo ? (
          <Image
            src={photo}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-primary">
            <BuildingsIcon aria-hidden="true" weight="duotone" className="size-10 opacity-70" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-display text-lg font-semibold leading-snug text-foreground text-balance">
            {hotel.name}
          </h3>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">
              {cityName}, {countryName}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
          {rated ? (
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <StarIcon aria-hidden="true" weight="fill" className="size-4 text-accent" />
              <span className="font-mono font-semibold tabular-nums">{hotel.ratingAvg.toFixed(1)}</span>
              <span className="text-muted-foreground">
                ({hotel.ratingCount} {hotel.ratingCount === 1 ? 'rating' : 'ratings'})
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <StarIcon aria-hidden="true" className="size-4" />
              No ratings yet
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <BedIcon aria-hidden="true" className="size-4" />
            <span>
              <span className="font-mono tabular-nums">{hotel.freeRoomCount}</span>{' '}
              {hotel.freeRoomCount === 1 ? 'room' : 'rooms'} free
            </span>
          </span>
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">From, per night</span>
            <span className="font-mono text-lg font-semibold text-foreground tabular-nums">
              {formatMoney(hotel.priceMinor, PLATFORM_CURRENCY)}
            </span>
            {nights > 1 && (
              <span className="text-xs text-muted-foreground">
                <span className="font-mono tabular-nums">{nights}</span> nights
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            See rooms
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 transition-transform duration-200 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

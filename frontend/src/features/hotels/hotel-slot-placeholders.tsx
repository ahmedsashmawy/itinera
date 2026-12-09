import Link from 'next/link';
import { BedIcon, CalendarBlankIcon, ChatCircleTextIcon, UsersIcon } from '@phosphor-icons/react/dist/ssr';
import { KiboRating } from '@/components/kibo/rating';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/lib/format/money';
import { formatRating, MAX_STAY_NIGHTS, PLATFORM_CURRENCY } from './hotel-format';
import type { RoomView } from './hotel-types';

/**
 * Same props as P6's `AvailableRoomsBookingPanel` (docs/plan-m2/README.md §5) plus the
 * rooms the SSR request already returned, so the swap is a one-line import change.
 */
export interface AvailableRoomsPlaceholderProps {
  hotelId: string;
  hotelName: string;
  isActive: boolean;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialRooms?: number;
  availableRooms?: RoomView[];
  nights?: number;
  /** Earliest selectable date (today, server clock); the backend re-checks in the hotel zone. */
  minDate: string;
}

/**
 * HTL-02 stay picker until P6 ships `<AvailableRoomsBookingPanel />`. A plain GET form
 * reloads this SSR page with `?checkIn=&checkOut=` so the free rooms render with no
 * client JavaScript. Holding rooms and checkout belong to P6's panel.
 */
export function AvailableRoomsPlaceholder({
  hotelId,
  hotelName,
  isActive,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialRooms,
  availableRooms,
  nights,
  minDate,
}: AvailableRoomsPlaceholderProps) {
  const hasStay = Boolean(initialCheckIn && initialCheckOut);
  const headingId = `hotel-${hotelId}-rooms-heading`;

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="font-display text-xl font-semibold text-foreground">
          Rooms &amp; availability
        </h2>
        <p className="text-sm text-muted-foreground">
          {isActive
            ? `Pick your dates to see which rooms at ${hotelName} are free for the whole stay.`
            : `${hotelName} is not taking new reservations right now.`}
        </p>
      </div>

      {isActive && (
        <form method="get" action={`/hotels/${hotelId}`} className="grid grid-cols-2 gap-3">
          <div className="col-span-2 flex flex-col gap-1.5 min-[480px]:col-span-1">
            <Label htmlFor="stay-check-in">Check-in</Label>
            <Input
              id="stay-check-in"
              name="checkIn"
              type="date"
              required
              min={minDate}
              defaultValue={initialCheckIn}
            />
          </div>
          <div className="col-span-2 flex flex-col gap-1.5 min-[480px]:col-span-1">
            <Label htmlFor="stay-check-out">Check-out</Label>
            <Input
              id="stay-check-out"
              name="checkOut"
              type="date"
              required
              min={minDate}
              defaultValue={initialCheckOut}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="stay-guests">Guests</Label>
            <Input
              id="stay-guests"
              name="guests"
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              defaultValue={initialGuests ?? 2}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="stay-rooms">Rooms</Label>
            <Input
              id="stay-rooms"
              name="rooms"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              defaultValue={initialRooms ?? 1}
            />
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">
            Check-out is the morning you leave. Stays can run up to {MAX_STAY_NIGHTS} nights.
          </p>
          <Button type="submit" className="col-span-2">
            <CalendarBlankIcon aria-hidden="true" />
            Check availability
          </Button>
        </form>
      )}

      {isActive && hasStay && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <p className="text-sm font-medium text-foreground" aria-live="polite">
            {availableRooms && availableRooms.length > 0
              ? `${availableRooms.length} ${availableRooms.length === 1 ? 'room is' : 'rooms are'} free for ${nights ?? ''} ${nights === 1 ? 'night' : 'nights'}`
              : 'No rooms are free for every night of these dates.'}
          </p>
          {availableRooms && availableRooms.length > 0 ? (
            <ul className="flex flex-col divide-y divide-border">
              {availableRooms.map((room) => (
                <li key={room.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-medium text-foreground">{room.type}</span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <BedIcon aria-hidden="true" className="size-3.5" />
                        {room.beds} {room.beds === 1 ? 'bed' : 'beds'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UsersIcon aria-hidden="true" className="size-3.5" />
                        Sleeps {room.maxOccupancy}
                      </span>
                      <span>Room {room.roomNumber}</span>
                    </span>
                  </div>
                  <span className="text-right">
                    <span className="block font-mono text-sm font-semibold tabular-nums text-foreground">
                      {formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)}
                    </span>
                    <span className="block text-xs text-muted-foreground">per night</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Try other dates, or{' '}
              <Link href="/hotels" className="font-medium text-primary underline underline-offset-2">
                search other hotels
              </Link>
              .
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export interface HotelReviewsPlaceholderProps {
  hotelId: string;
  initialRatingAvg: number;
  initialRatingCount: number;
}

/** HTL-02 rating summary until P6 ships `<HotelReviewsSection />` (same props). */
export function HotelReviewsPlaceholder({
  hotelId,
  initialRatingAvg,
  initialRatingCount,
}: HotelReviewsPlaceholderProps) {
  const headingId = `hotel-${hotelId}-reviews-heading`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <h2 id={headingId} className="font-display text-2xl font-semibold text-foreground">
        Guest reviews
      </h2>
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-5">
        <span className="flex size-11 items-center justify-center rounded-full bg-surface-subtle text-primary">
          <ChatCircleTextIcon aria-hidden="true" weight="duotone" className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          {initialRatingCount > 0 ? (
            <KiboRating value={initialRatingAvg} readOnly label="Average guest rating" />
          ) : null}
          <p className="text-sm text-muted-foreground">
            {initialRatingCount > 0
              ? formatRating(initialRatingAvg, initialRatingCount)
              : 'No guest has reviewed this hotel yet. Reviews come from completed stays.'}
          </p>
        </div>
      </div>
    </section>
  );
}

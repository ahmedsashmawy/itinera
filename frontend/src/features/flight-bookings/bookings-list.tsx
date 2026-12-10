import Link from 'next/link';
import {
  AirplaneTiltIcon,
  CalendarDotsIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/dist/ssr';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { cn } from '@/lib/utils';
import type { PagedResponse } from '@/lib/api/types';
import { formatMoney } from '@/lib/format/money';
import {
  bookingGroupLabel,
  bookingTypeLabel,
  cabinClassLabel,
  formatBookingInstant,
  routeLabel,
} from './booking-format';
import { BookingsPagination } from './bookings-pagination';
import { bookingsHref, flightBookingDetailHref, type BookingTab } from './bookings-params';
import type { BookingGroup, FlightBookingRow } from './my-bookings-types';

const EMPTY_COPY: Record<BookingGroup, { title: string; description: string }> = {
  upcoming: {
    title: 'No upcoming flights',
    description:
      'When you hold or confirm a flight, it lands here with its reference, departure time and status.',
  },
  past: {
    title: 'No past flights yet',
    description:
      'Completed and expired bookings move here once their departure day has passed.',
  },
  cancelled: {
    title: 'No cancelled bookings',
    description: 'Bookings you cancel stay here with their refund state for your records.',
  },
};

function FlightBookingRowCard({ row }: { row: FlightBookingRow }) {
  const departureDate = formatBookingInstant(row.departureUtc, row.timeZone, 'date');
  const departureTime = formatBookingInstant(row.departureUtc, row.timeZone, 'time');
  const departureZone = formatBookingInstant(row.departureUtc, row.timeZone, 'shortTimeZone');
  const returnDate = formatBookingInstant(row.returnDepartureUtc, row.timeZone, 'date');
  const flightLabel = [row.airlineName, row.flightNumber].filter(Boolean).join(' ');

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-colors hover:border-primary/40 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={row.status} />
            <Badge variant="outline">{bookingTypeLabel(row.type)}</Badge>
            {row.reference && (
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {row.reference}
              </span>
            )}
          </div>
          <h2 className="font-display text-lg font-semibold leading-snug text-foreground">
            <Link
              href={flightBookingDetailHref(row.bookingId)}
              className="underline-offset-4 hover:text-primary hover:underline"
            >
              {routeLabel(row.departureAirportId, row.arrivalAirportId)}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {Boolean(flightLabel) && (
              <>
                <span>{flightLabel}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{cabinClassLabel(row.cabinClass)}</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-0.5 sm:items-end">
          <span className="font-mono text-base font-semibold tabular-nums text-foreground">
            {formatMoney(row.totalMinor, 'USD')}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <UsersThreeIcon aria-hidden="true" className="size-3.5" />
            {row.passengerCount} {row.passengerCount === 1 ? 'passenger' : 'passengers'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <CalendarDotsIcon aria-hidden="true" className="size-3.5" />
          {row.departureUtc ? (
            <>
              {departureDate} · {departureTime} {departureZone}
            </>
          ) : (
            'Departure to be scheduled'
          )}
        </span>
        {row.returnDepartureUtc && <span>Return {returnDate}</span>}
      </div>

      {row.passengers.length > 0 && (
        <p className="break-words text-xs text-muted-foreground">
          Travellers: {row.passengers.join(', ')}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs text-muted-foreground">
          Booking reference {row.reference ?? 'issued after payment'}
        </span>
        <Button asChild variant="outline" size="sm">
          <Link href={flightBookingDetailHref(row.bookingId)}>
            View booking
          </Link>
        </Button>
      </div>
    </article>
  );
}

/**
 * FLT-25: the Flights panel inside the `/bookings` host. The group filter is a
 * link row, not a select, so the current group is shareable and works without
 * JavaScript; pagination is the only client island.
 */
export function BookingsList({
  result,
  tab,
  group,
}: {
  result: PagedResponse<FlightBookingRow>;
  tab: BookingTab;
  group: BookingGroup;
}) {
  const empty = EMPTY_COPY[group];

  return (
    <div className="flex flex-col gap-4">
      <nav
        aria-label="Booking groups"
        className="flex w-full flex-wrap gap-1.5 rounded-lg border border-border bg-surface-subtle p-1 sm:w-auto sm:self-start"
      >
        {(['upcoming', 'past', 'cancelled'] as const).map((value) => {
          const active = value === group;
          return (
            <Link
              key={value}
              href={bookingsHref({ tab, group: value })}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-9 flex-1 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors sm:min-h-8 sm:flex-none',
                active
                  ? 'bg-card text-foreground shadow-2xs'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
              )}
            >
              {bookingGroupLabel(value)}
            </Link>
          );
        })}
      </nav>

      {result.data.length === 0 ? (
        <EmptyState
          headingAs="h2"
          title={empty.title}
          description={empty.description}
          actionLabel={group === 'upcoming' ? 'Search flights' : undefined}
          actionHref={group === 'upcoming' ? '/flights' : undefined}
          icon={<AirplaneTiltIcon aria-hidden="true" weight="duotone" className="size-5" />}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {result.data.map((row) => (
              <li key={row.bookingId}>
                <FlightBookingRowCard row={row} />
              </li>
            ))}
          </ul>
          <BookingsPagination meta={result.meta} tab={tab} group={group} />
        </>
      )}
    </div>
  );
}

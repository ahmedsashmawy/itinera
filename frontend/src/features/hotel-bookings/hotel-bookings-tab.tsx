'use client';

import * as React from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowRight as ArrowRightIcon,
  Bed as BedIcon,
  Calendar as CalendarBlankIcon,
  Users as UsersIcon,
  CircleAlert as WarningCircleIcon,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PagedResponse } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import {
  BOOKING_GROUPS,
  GROUP_LABELS,
  PLATFORM_CURRENCY,
  formatStay,
  guestSummary,
  plural,
  roomNumbers,
  type BookingGroup,
  type HotelBookingListItem,
} from './hotel-booking-model';

const EMPTY_COPY: Record<BookingGroup, { title: string; description: string }> = {
  upcoming: {
    title: 'No upcoming stays',
    description: 'Hotel reservations you hold or have confirmed show here until check-out.',
  },
  past: {
    title: 'No past stays yet',
    description: 'Completed and expired reservations move here after check-out.',
  },
  cancelled: {
    title: 'No cancelled stays',
    description: 'Reservations you cancel show here with their refund.',
  },
};

/**
 * HTL-20 hotel tab, mounted by P4 inside `/bookings`. Groups come from the
 * backend (`?group=upcoming|past|cancelled`, hotel-local clocks); there is no
 * `?status=` filter. Each card opens `/bookings/hotels/${id}`.
 */
export function HotelBookingsTab() {
  const [group, setGroup] = React.useState<BookingGroup>('upcoming');
  const [pages, setPages] = React.useState<Record<BookingGroup, number>>({ upcoming: 1, past: 1, cancelled: 1 });

  return (
    <Tabs value={group} onValueChange={(value) => setGroup(value as BookingGroup)} className="flex flex-col gap-4">
      <TabsList aria-label="Hotel reservations by group" className="self-start">
        {BOOKING_GROUPS.map((key) => (
          <TabsTrigger key={key} value={key}>
            {GROUP_LABELS[key]}
          </TabsTrigger>
        ))}
      </TabsList>
      {BOOKING_GROUPS.map((key) => (
        <TabsContent key={key} value={key} className="mt-0">
          {group === key && (
            <HotelBookingGroup
              group={key}
              page={pages[key]}
              onPageChange={(page) => setPages((current) => ({ ...current, [key]: page }))}
            />
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}

function HotelBookingGroup({
  group,
  page,
  onPageChange,
}: {
  group: BookingGroup;
  page: number;
  onPageChange: (page: number) => void;
}) {
  const { redirectToLogin } = useAuth();
  const query = useQuery({
    queryKey: ['hotel-bookings', group, page],
    queryFn: () =>
      apiFetch<PagedResponse<HotelBookingListItem>>(
        `/api/hotel-bookings?${new URLSearchParams({ group, page: String(page) }).toString()}`,
      ),
    placeholderData: keepPreviousData,
  });

  const sessionLost =
    query.error instanceof ApiRequestError && (query.error.status === 401 || query.error.code === 'AUTH_REQUIRED');
  React.useEffect(() => {
    if (sessionLost) redirectToLogin();
  }, [sessionLost, redirectToLogin]);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-hidden="true">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (query.isError && !query.data) {
    return (
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>Your hotel reservations could not load</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <span>{query.error instanceof Error ? query.error.message : 'Please try again.'}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const rows = query.data?.data ?? [];
  if (rows.length === 0) {
    return (
      <EmptyState
        headingAs="h3"
        icon={<BedIcon aria-hidden="true" className="size-5" />}
        title={EMPTY_COPY[group].title}
        description={EMPTY_COPY[group].description}
        actionLabel={group === 'upcoming' ? 'Find a hotel' : undefined}
        actionHref={group === 'upcoming' ? '/hotels' : undefined}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={query.isFetching || undefined}>
      <ul className={cn('flex flex-col gap-3 transition-opacity', query.isPlaceholderData && 'opacity-60')}>
        {rows.map((booking) => (
          <li key={booking.id}>
            <HotelBookingCard booking={booking} />
          </li>
        ))}
      </ul>
      {query.data && <PaginationBar meta={query.data.meta} onPageChange={onPageChange} />}
    </div>
  );
}

function HotelBookingCard({ booking }: { booking: HotelBookingListItem }) {
  const hotelName = booking.hotel.name ?? 'Hotel';
  return (
    <Link
      href={`/bookings/hotels/${encodeURIComponent(booking.id)}`}
      className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-out)] hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-display text-lg font-semibold text-foreground">{hotelName}</span>
          <BookingStatusBadge status={booking.status} />
        </div>
        <p className="font-mono text-xs text-muted-foreground tabular-nums">
          {booking.reference ? (
            <>
              Ref <span className="font-medium text-foreground">{booking.reference}</span>
            </>
          ) : (
            'A booking reference is issued after payment.'
          )}
        </p>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarBlankIcon aria-hidden="true" className="size-4" />
            <span className="font-mono tabular-nums">{formatStay(booking.checkIn, booking.checkOut)}</span>
            <span>· {plural(booking.nights, 'night', 'nights')}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BedIcon aria-hidden="true" className="size-4" />
            <span className="font-mono tabular-nums">{roomNumbers(booking.rooms)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UsersIcon aria-hidden="true" className="size-4" />
            {guestSummary(booking.guests)}
          </span>
        </p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3 sm:flex-col sm:items-end sm:gap-1 sm:border-0 sm:pt-0">
        <span className="font-mono text-lg font-semibold text-foreground tabular-nums">
          {formatMoney(booking.totalMinor, PLATFORM_CURRENCY)}
        </span>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
          View details
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 transition-transform duration-150 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        </span>
      </div>
    </Link>
  );
}

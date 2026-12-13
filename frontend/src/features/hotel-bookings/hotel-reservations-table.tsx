'use client';

import * as React from 'react';
import { useQueryStates } from 'nuqs';
import type { ColumnDef } from '@tanstack/react-table';
import type { DateRange } from 'react-day-picker';
import { CalendarBlankIcon, FunnelSimpleIcon, XIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KiboCalendar } from '@/components/kibo/calendar';
import { KiboDataTable } from '@/components/kibo/data-table';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { PagedResponse } from '@/lib/api/types';
import { formatMoney } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import {
  BOOKING_STATUSES,
  PLATFORM_CURRENCY,
  formatCalendarDate,
  formatStay,
  guestSummary,
  parseIsoDate,
  toIsoDate,
  totalGuests,
  type HotelBookingStatus,
  type HotelReservationRow,
  type ReservationFilters,
} from './hotel-booking-model';
import { reservationParsers } from './reservation-search-params';

const STATUS_LABELS: Record<HotelBookingStatus, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

const COLUMNS: ColumnDef<HotelReservationRow>[] = [
  {
    id: 'reference',
    header: 'Reference',
    cell: ({ row }) =>
      row.original.reference ? (
        <span className="font-mono text-sm font-medium text-foreground tabular-nums">{row.original.reference}</span>
      ) : (
        <span className="text-xs text-muted-foreground">Not issued</span>
      ),
  },
  {
    id: 'guest',
    header: 'Guest',
    cell: ({ row }) => (
      <span className="flex min-w-36 flex-col">
        <span className="font-medium text-foreground">{row.original.guest.name}</span>
        {row.original.guest.email && <span className="text-xs text-muted-foreground">{row.original.guest.email}</span>}
      </span>
    ),
  },
  {
    id: 'stay',
    header: 'Stay',
    cell: ({ row }) => (
      <span className="font-mono text-sm whitespace-nowrap tabular-nums">
        {formatStay(row.original.checkIn, row.original.checkOut)}
      </span>
    ),
  },
  {
    id: 'rooms',
    header: 'Rooms',
    cell: ({ row }) => (
      <span className="flex min-w-32 flex-col text-sm">
        <span className="font-mono tabular-nums">{row.original.rooms.map((room) => room.roomNumber).join(', ')}</span>
        <span className="text-xs text-muted-foreground">{guestSummary(totalGuests(row.original.rooms))}</span>
      </span>
    ),
  },
  {
    id: 'total',
    header: () => <span className="block text-right">Total</span>,
    cell: ({ row }) => (
      <span className="block text-right font-mono text-sm whitespace-nowrap tabular-nums">
        {formatMoney(row.original.totalMinor, PLATFORM_CURRENCY)}
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    cell: ({ row }) => <BookingStatusBadge status={row.original.status} />,
  },
];

/** A one-sided `?from=` or `?to=` (e.g. a shared link) is still a filter, so say so. */
export function rangeLabel(from: string | null, to: string | null): string {
  if (from && to) return `${formatCalendarDate(from)} – ${formatCalendarDate(to)}`;
  if (from) return `From ${formatCalendarDate(from)}`;
  if (to) return `Until ${formatCalendarDate(to)}`;
  return 'Any dates';
}

function ReservationCard({ row }: { row: HotelReservationRow }) {
  return (
    <article className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm shadow-[var(--shadow-card)]">
      <header className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="font-medium text-foreground">{row.guest.name}</span>
          {row.guest.email && <span className="truncate text-xs text-muted-foreground">{row.guest.email}</span>}
        </span>
        <BookingStatusBadge status={row.status} />
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">Ref</dt>
        <dd className="font-mono tabular-nums">{row.reference ?? 'Not issued'}</dd>
        <dt className="text-muted-foreground">Stay</dt>
        <dd className="font-mono tabular-nums">{formatStay(row.checkIn, row.checkOut)}</dd>
        <dt className="text-muted-foreground">Rooms</dt>
        <dd>
          <span className="font-mono tabular-nums">{row.rooms.map((room) => room.roomNumber).join(', ')}</span>
          <span className="text-muted-foreground"> · {guestSummary(totalGuests(row.rooms))}</span>
        </dd>
        <dt className="text-muted-foreground">Total</dt>
        <dd className="font-mono font-semibold tabular-nums">{formatMoney(row.totalMinor, PLATFORM_CURRENCY)}</dd>
      </dl>
    </article>
  );
}

export interface HotelReservationsTableProps {
  filters: ReservationFilters;
  page: PagedResponse<HotelReservationRow>;
}

/**
 * HTL-22 client island: status and stay-date filters in the URL (the Server
 * Component refetches on change), the reservation table and pagination.
 */
export function HotelReservationsTable({ filters, page }: HotelReservationsTableProps) {
  const [isPending, startTransition] = React.useTransition();
  const [datesOpen, setDatesOpen] = React.useState(false);
  /**
   * The range being picked. react-day-picker v9 (`mode="range"`, `resetOnSelect`)
   * reports `{ from, to: undefined }` after the first click, so the half-picked
   * range must live here until the second click; the URL only gets whole ranges.
   */
  const [draftRange, setDraftRange] = React.useState<DateRange | undefined>(undefined);
  const [, setParams] = useQueryStates(reservationParsers, { shallow: false, startTransition, history: 'push' });

  const urlRange: DateRange | undefined =
    filters.from || filters.to ? { from: parseIsoDate(filters.from), to: parseIsoDate(filters.to) } : undefined;
  const hasFilters = Boolean(filters.status || filters.from || filters.to);

  const openDates = (open: boolean) => {
    if (open) setDraftRange(urlRange);
    setDatesOpen(open);
  };

  const changeRange = (next: DateRange | undefined) => {
    setDraftRange(next);
    if (!next?.from) {
      void setParams({ from: null, to: null, page: null });
      return;
    }
    if (next.to) {
      void setParams({ from: toIsoDate(next.from), to: toIsoDate(next.to), page: null });
      setDatesOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex min-w-0 flex-col gap-1.5 sm:w-52">
          <Label htmlFor="reservation-status">Status</Label>
          <Select
            value={filters.status ?? 'all'}
            onValueChange={(value) =>
              void setParams({ status: value === 'all' ? null : (value as HotelBookingStatus), page: null })
            }
          >
            <SelectTrigger id="reservation-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {BOOKING_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 sm:w-72">
          <Label htmlFor="reservation-dates">Stays overlapping</Label>
          <Popover open={datesOpen} onOpenChange={openDates}>
            <PopoverTrigger asChild>
              <Button
                id="reservation-dates"
                type="button"
                variant="outline"
                className={cn(
                  'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                  !filters.from && !filters.to && 'text-muted-foreground',
                )}
              >
                <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                <span className="truncate">{rangeLabel(filters.from, filters.to)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start" aria-label="Choose a date range">
              <KiboCalendar
                mode="range"
                resetOnSelect
                selected={draftRange}
                defaultMonth={draftRange?.from ?? draftRange?.to}
                className="border-0 bg-transparent"
                onSelect={changeRange}
              />
            </PopoverContent>
          </Popover>
        </div>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            className="self-start sm:self-auto"
            onClick={() => void setParams({ status: null, from: null, to: null, page: null })}
          >
            <XIcon aria-hidden="true" data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>

      <p className="inline-flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        <FunnelSimpleIcon aria-hidden="true" className="size-4" />
        {page.meta.total === 1 ? '1 reservation' : `${page.meta.total} reservations`}
        {hasFilters ? ' match these filters' : ''}
      </p>

      <div className={cn('transition-opacity', isPending && 'opacity-60')} aria-busy={isPending || undefined}>
        {page.data.length > 0 && (
          // Phones get stacked cards; the table needs more width than 390px to stay readable.
          <ul className="flex flex-col gap-3 md:hidden">
            {page.data.map((row) => (
              <li key={row.id}>
                <ReservationCard row={row} />
              </li>
            ))}
          </ul>
        )}
        <div className={cn(page.data.length > 0 && 'hidden md:block')}>
          <KiboDataTable
            sortable={false}
            columns={COLUMNS}
            data={page.data}
            emptyTitle={hasFilters ? 'No reservations match' : 'No reservations yet'}
            emptyDescription={
              hasFilters
                ? 'Try another status or date range, or clear the filters.'
                : 'Reservations for your hotel appear here as guests book.'
            }
          />
        </div>
      </div>

      <PaginationBar meta={page.meta} onPageChange={(next) => void setParams({ page: next })} />
    </div>
  );
}

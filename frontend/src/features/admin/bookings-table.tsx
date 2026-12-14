'use client';

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { KiboDataTable } from '@/components/kibo/data-table';
import type { AdminBookingView } from '@/features/admin/admin-data-types';
import { formatInTimeZone } from '@/lib/format/dates';
import { bookingStatusLabel } from '@/lib/format/labels';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';

/** F39: one date grammar for both kinds — a short calendar date in UTC. */
function bookingDates(row: AdminBookingView): string {
  if (row.type === 'hotel' && row.dates.checkIn) {
    return [row.dates.checkIn, row.dates.checkOut]
      .filter((value): value is string => Boolean(value))
      .map((value) => formatInTimeZone(value, 'UTC', 'date'))
      .join(' → ');
  }
  if (row.dates.departureUtc) {
    return formatInTimeZone(row.dates.departureUtc, 'UTC', 'date');
  }
  return '—';
}

const COLUMNS: ColumnDef<AdminBookingView>[] = [
  {
    accessorKey: 'reference',
    header: 'Reference',
    cell: ({ row }) => (
      <span className="font-mono text-xs whitespace-nowrap tabular-nums">
        {row.original.reference ?? '—'}
      </span>
    ),
  },
  {
    accessorKey: 'type',
    header: 'Type',
    cell: ({ row }) => <span className="whitespace-nowrap capitalize">{row.original.type}</span>,
  },
  {
    id: 'traveler',
    accessorFn: (row) => row.user.name ?? row.user.email ?? '',
    header: 'Traveler',
    cell: ({ row }) => (
      <span className="flex min-w-0 flex-col">
        <span className="block truncate font-medium">{row.original.user.name ?? 'Unknown'}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {row.original.user.email ?? '—'}
        </span>
      </span>
    ),
  },
  {
    id: 'provider',
    accessorFn: (row) => row.provider.name ?? '',
    header: 'Provider',
    cell: ({ row }) => (
      <span className="whitespace-nowrap">{row.original.provider.name ?? '—'}</span>
    ),
  },
  {
    id: 'dates',
    accessorFn: (row) => bookingDates(row),
    header: 'Dates',
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-xs tabular-nums">{bookingDates(row.original)}</span>
    ),
  },
  {
    accessorKey: 'totalMinor',
    header: 'Amount',
    cell: ({ row }) => (
      <span className="whitespace-nowrap font-mono tabular-nums">
        {formatMoney(row.original.totalMinor, row.original.currency ?? PLATFORM_CURRENCY)}
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-xs">{bookingStatusLabel(row.original.status)}</span>
    ),
  },
];

/** F46: server-paginated data — client sorting would only reorder the current page. */
export function BookingsTable({ rows }: { rows: AdminBookingView[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
      <KiboDataTable
        columns={COLUMNS}
        data={rows}
        emptyTitle="No bookings found"
        emptyDescription="Try a different type, status or date range."
        sortable={false}
        exportCsv={{ filename: 'admin-bookings.csv' }}
      />
    </div>
  );
}

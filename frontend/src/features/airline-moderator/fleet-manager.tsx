'use client';

import * as React from 'react';
import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';
import {
  Plane as AirplaneTiltIcon,
  Pencil as PencilSimpleIcon,
  Armchair as SeatIcon,
  CircleAlert as WarningCircleIcon,
  CircleX as XCircleIcon,
  Search as MagnifyingGlassIcon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { formatInTimeZone, formatDuration } from '@/lib/format/dates';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { CancelFlightDialog } from './cancel-flight-dialog';
import { CabinManagerDialog } from './cabin-manager-dialog';
import { FlightFormDialog } from './flight-form-dialog';
import { fleetParsers, normalizeFleetStatus } from './fleet-search-params';
import type {
  AirlineProfile,
  CabinClass,
  FlightStatus,
  OperatorFlight,
  OperatorFlightsResponse,
} from './types';

const STATUS_OPTIONS: Array<{ value: FlightStatus | ''; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'departed', label: 'Departed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Radix reserves the empty string, so "all statuses" travels as a sentinel. */
const ALL_STATUSES = '__all__';

const CABIN_SHORT: Record<CabinClass, string> = {
  economy: 'Econ',
  premium_economy: 'Prem',
  business: 'Biz',
  first: 'First',
};

function flightsPath(page: number, status: FlightStatus | ''): string {
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set('status', status);
  return `/api/flights?${params.toString()}`;
}

export interface FleetManagerProps {
  airline: AirlineProfile;
  initialFlights: OperatorFlightsResponse;
  initialStatus: FlightStatus | '';
}

/** FLT-03 / FLT-04 / FLT-05 / FLT-06: the moderator's own flight fleet. */
export function FleetManager({ airline, initialFlights, initialStatus }: FleetManagerProps) {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState('');
  /**
   * FLT-03: the status filter lives in `?status=`. Updates stay shallow so the
   * loaded client table keeps its data and paging, while the address bar records
   * the filter for reloads, shared links and Back/Forward navigation.
   */
  const [{ status: urlStatus }, setParams] = useQueryStates(fleetParsers, {
    shallow: true,
    history: 'push',
  });
  const status: FlightStatus | '' = normalizeFleetStatus(urlStatus);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [cabinsId, setCabinsId] = React.useState<string | null>(null);
  const [cancelId, setCancelId] = React.useState<string | null>(null);

  const query = useQuery({
    queryKey: ['operator-flights', page, status],
    queryFn: () => apiFetch<OperatorFlightsResponse>(flightsPath(page, status)),
    initialData: page === 1 && status === initialStatus ? initialFlights : undefined,
    placeholderData: keepPreviousData,
  });

  const rows = query.data?.data ?? [];
  const meta = query.data?.meta;
  const editingFlight = rows.find((row) => row.id === editingId) ?? null;
  const cabinsFlight = rows.find((row) => row.id === cabinsId) ?? null;
  const cancelFlight = rows.find((row) => row.id === cancelId) ?? null;

  /** Client-side only: the server still owns paging and the `?status=` filter. */
  const searchTerm = search.trim().toLowerCase();
  const filteredRows = searchTerm
    ? rows.filter((flight) =>
        [
          flight.flightNumber,
          flight.departureAirportId,
          flight.arrivalAirportId,
          `${flight.departureAirportId} ${flight.arrivalAirportId}`,
        ].some((value) => value.toLowerCase().includes(searchTerm)),
      )
    : rows;

  const columns: ColumnDef<OperatorFlight>[] = [
    {
      accessorKey: 'flightNumber',
      header: 'Flight',
      cell: ({ row }) => (
        <div className="flex flex-col gap-1 whitespace-nowrap">
          <span className="font-mono text-sm font-semibold text-foreground">
            {row.original.flightNumber}
          </span>
          <BookingStatusBadge status={row.original.status} />
        </div>
      ),
    },
    {
      id: 'route',
      accessorFn: (row) => `${row.departureAirportId} → ${row.arrivalAirportId}`,
      header: 'Route & local times',
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
            {row.original.departureAirportId} → {row.original.arrivalAirportId}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatInTimeZone(row.original.departureUtc, row.original.departureTimeZone, 'date')}{' '}
            {formatInTimeZone(row.original.departureUtc, row.original.departureTimeZone, 'time')}{' '}
            {formatInTimeZone(
              row.original.departureUtc,
              row.original.departureTimeZone,
              'shortTimeZone',
            )}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            →{' '}
            {formatInTimeZone(row.original.arrivalUtc, row.original.arrivalTimeZone, 'date')}{' '}
            {formatInTimeZone(row.original.arrivalUtc, row.original.arrivalTimeZone, 'time')}{' '}
            {formatInTimeZone(row.original.arrivalUtc, row.original.arrivalTimeZone, 'shortTimeZone')}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'durationMin',
      header: 'Duration',
      cell: ({ row }) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDuration(row.original.durationMin)}
        </span>
      ),
    },
    {
      id: 'cabins',
      accessorFn: (row) =>
        row.cabins.map((cabin) => `${CABIN_SHORT[cabin.cabinClass]} ${cabin.capacity}`).join(', '),
      header: 'Cabins',
      cell: ({ row }) =>
        row.original.cabins.length === 0 ? (
          <span className="text-xs text-status-pending">No cabins</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {row.original.cabins.map((cabin) => (
              <span
                key={cabin.id}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-subtle/60 px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground"
              >
                {CABIN_SHORT[cabin.cabinClass]} · {cabin.capacity}
              </span>
            ))}
          </span>
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableHiding: false,
      enableSorting: false,
      cell: ({ row }) => {
        const flight = row.original;
        const editable = flight.status === 'scheduled';
        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11 min-w-11 gap-1"
              disabled={!editable}
              onClick={() => setEditingId(flight.id)}
            >
              <PencilSimpleIcon aria-hidden="true" className="size-3.5" />
              Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11 min-w-11 gap-1"
              disabled={!editable}
              title={editable ? undefined : 'Only Scheduled flights can change cabins.'}
              onClick={() => setCabinsId(flight.id)}
            >
              <SeatIcon aria-hidden="true" className="size-3.5" />
              Cabins
            </Button>
            <Button asChild size="sm" variant="ghost" className="min-h-11 min-w-11">
              <Link href={`/moderator/airline/flights/${flight.id}/bookings`}>Bookings</Link>
            </Button>
            {editable ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11 min-w-11 gap-1 text-status-danger hover:text-status-danger"
                onClick={() => setCancelId(flight.id)}
              >
                <XCircleIcon aria-hidden="true" className="size-3.5" />
                Cancel
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

  const refresh = React.useCallback(() => {
    void query.refetch();
  }, [query]);

  const handleStatusChange = (next: string) => {
    const value = normalizeFleetStatus(next === ALL_STATUSES ? '' : next);
    setPage(1);
    void setParams({ status: value || null });
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!airline.baggagePolicy ? (
        <Alert id="baggage-policy-banner" variant="warning">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Set your baggage policy before creating flights</AlertTitle>
          <AlertDescription>
            New flights copy the airline baggage allowance, so you cannot create a flight until a
            policy exists.{' '}
            <Link
              className="font-medium underline underline-offset-2"
              href="/moderator/airline"
            >
              Configure the baggage policy
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-64">
          <label htmlFor="fleet-search" className="text-sm font-medium text-foreground">
            Search flights
          </label>
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="fleet-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Flight number, route or airport…"
              className="pl-9"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <label htmlFor="fleet-status" className="text-sm font-medium text-foreground">
            Status
          </label>
          <Select value={status || ALL_STATUSES} onValueChange={handleStatusChange}>
            <SelectTrigger id="fleet-status" className="w-full sm:max-w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem
                  key={option.value || ALL_STATUSES}
                  value={option.value || ALL_STATUSES}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            disabled={query.isFetching}
          >
            {query.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button
            type="button"
            onClick={() => setCreateOpen(true)}
            aria-describedby={!airline.baggagePolicy ? 'baggage-policy-banner' : undefined}
          >
            Create flight
          </Button>
        </div>
      </div>

      {query.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Your flights could not be loaded</AlertTitle>
          <AlertDescription>
            {query.error instanceof Error ? query.error.message : 'Please refresh and try again.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 && !query.isLoading ? (
            <div className="p-4">
              <EmptyState
                title={status ? 'No flights match this status' : 'No flights yet'}
                description={
                  status
                    ? 'Try another status or clear the filter to see your whole fleet.'
                    : 'Create your first flight, then add cabins so travelers can book it.'
                }
                actionLabel="Create a flight"
                onAction={() => setCreateOpen(true)}
                icon={<AirplaneTiltIcon aria-hidden="true" className="size-8" />}
              />
            </div>
          ) : (
            <div className="overflow-x-auto p-4">
              <KiboDataTable
                columns={columns}
                data={filteredRows}
                emptyTitle="No flights match your search"
                emptyDescription="Try a different flight number, route or airport."
                enableColumnVisibility
                exportCsv={{ filename: 'airline-fleet.csv' }}
                sortable={false}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {meta ? (
        <PaginationBar
          meta={meta}
          onPageChange={(next) => {
            setPage(next);
          }}
        />
      ) : null}

      <FlightFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        onSaved={refresh}
      />
      <FlightFormDialog
        open={Boolean(editingFlight)}
        onOpenChange={(open) => {
          if (!open) setEditingId(null);
        }}
        mode="edit"
        flight={editingFlight ?? undefined}
        onSaved={refresh}
      />
      <CabinManagerDialog
        open={Boolean(cabinsFlight)}
        onOpenChange={(open) => {
          if (!open) setCabinsId(null);
        }}
        flight={cabinsFlight}
        airline={airline}
        onSaved={refresh}
      />
      <CancelFlightDialog
        open={Boolean(cancelFlight)}
        onOpenChange={(open) => {
          if (!open) setCancelId(null);
        }}
        flight={cancelFlight}
        onCancelled={refresh}
      />
    </div>
  );
}

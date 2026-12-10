'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  DownloadSimpleIcon,
  UsersThreeIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { formatDuration, formatInTimeZone } from '@/lib/format/dates';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BookingStatusBadge } from '@/components/shared/booking-status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { FlightDetail } from '@/features/flights/flight-detail';
import { CABIN_LABELS, type FlightBookingsResponse } from './types';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const quoted = /filename="([^"]+)"/i.exec(header);
  if (quoted?.[1]) return quoted[1];
  const plain = /filename=([^;]+)/i.exec(header);
  return plain?.[1]?.trim() || fallback;
}

export interface BookingsManifestProps {
  flight: FlightDetail;
  initialBookings: FlightBookingsResponse;
}

/** FLT-29 / GEN-06: per-flight manifest, per-cabin seats remaining and CSV export. */
export function BookingsManifest({ flight, initialBookings }: BookingsManifestProps) {
  const [page, setPage] = React.useState(1);
  const [exporting, setExporting] = React.useState(false);

  const query = useQuery({
    queryKey: ['flight-bookings', flight.id, page],
    queryFn: () =>
      apiFetch<FlightBookingsResponse>(`/api/flights/${flight.id}/bookings?page=${page}`),
    initialData: page === 1 ? initialBookings : undefined,
    placeholderData: keepPreviousData,
  });

  const rows = query.data?.data ?? [];
  const meta = query.data?.meta;
  const seatsRemaining = meta?.seatsRemaining ?? [];

  const fallbackFilename = `flight-${flight.flightNumber.replace(/[^A-Za-z0-9_-]/g, '_')}-passengers.csv`;

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await fetch(
        `/api/flights/${encodeURIComponent(flight.id)}/passengers/export`,
        { credentials: 'include' },
      );

      if (!response.ok) {
        let message =
          response.status === 401
            ? 'Your session expired. Sign in again and retry the export.'
            : 'The passenger list could not be exported.';
        try {
          const body = (await response.json()) as { message?: string | string[] };
          if (Array.isArray(body.message)) message = body.message.join(' ');
          else if (body.message) message = body.message;
        } catch {
          // A non-JSON error body keeps the fallback message.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const filename = filenameFromDisposition(
        response.headers.get('Content-Disposition'),
        fallbackFilename,
      );
      downloadBlob(blob, filename);
      toast.success('Passenger list downloaded.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-semibold text-foreground">
            Passenger manifest
          </h2>
          <p className="text-sm text-muted-foreground">
            {flight.airline.name} {flight.flightNumber} · {flight.departureAirport.id} →{' '}
            {flight.arrivalAirport.id}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/moderator/airline/flights">
              <ArrowLeftIcon aria-hidden="true" className="size-4" />
              Back to flights
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={handleExport}
            disabled={exporting}
            aria-busy={exporting}
          >
            <DownloadSimpleIcon aria-hidden="true" className="size-4" />
            {exporting ? 'Preparing CSV…' : 'Export CSV'}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle as="h3">Flight</CardTitle>
            <BookingStatusBadge status={flight.status} />
          </div>
          <CardDescription>
            All times are shown in each airport&apos;s local time zone.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Departs</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {formatInTimeZone(flight.departureUtc, flight.departureAirport.timeZone, 'date')}{' '}
              {formatInTimeZone(flight.departureUtc, flight.departureAirport.timeZone, 'time')}
            </span>
            <span className="text-xs text-muted-foreground">
              {flight.departureAirport.name} · {flight.departureAirport.timeZone}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Arrives</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {formatInTimeZone(flight.arrivalUtc, flight.arrivalAirport.timeZone, 'date')}{' '}
              {formatInTimeZone(flight.arrivalUtc, flight.arrivalAirport.timeZone, 'time')}
            </span>
            <span className="text-xs text-muted-foreground">
              {flight.arrivalAirport.name} · {flight.arrivalAirport.timeZone}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Duration</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {formatDuration(flight.durationMin)}
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Bookings</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {meta?.total ?? 0}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h3">Seats remaining per cabin</CardTitle>
          <CardDescription>
            Capacity minus booked and held seats, derived from the live cabin inventory.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {seatsRemaining.length === 0 ? (
            <p className="text-sm text-muted-foreground">This flight has no cabins yet.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {seatsRemaining.map((cabin) => {
                const percent = cabin.capacity > 0 ? (cabin.available / cabin.capacity) * 100 : 0;
                return (
                  <li key={cabin.cabinId} className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {CABIN_LABELS[cabin.cabinClass] ?? cabin.cabinClass}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {cabin.available} / {cabin.capacity} available
                      </span>
                    </div>
                    <Progress
                      value={percent}
                      aria-label={`${CABIN_LABELS[cabin.cabinClass] ?? cabin.cabinClass} seats remaining`}
                    />
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {cabin.booked} booked · {cabin.held} held
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h3">Bookings</CardTitle>
          <CardDescription>
            Confirmed, completed and cancelled bookings on this flight.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {query.isError ? (
            <div className="p-4">
              <Alert variant="destructive">
                <WarningCircleIcon aria-hidden="true" weight="duotone" />
                <AlertTitle>Bookings could not be loaded</AlertTitle>
                <AlertDescription>
                  {query.error instanceof Error
                    ? query.error.message
                    : 'Please refresh and try again.'}
                </AlertDescription>
              </Alert>
            </div>
          ) : rows.length === 0 && !query.isLoading ? (
            <div className="p-4">
              <EmptyState
                title="No bookings on this flight"
                description="Confirmed, completed and cancelled bookings will appear here."
                icon={<UsersThreeIcon aria-hidden="true" weight="duotone" className="size-8" />}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[44rem]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Passengers</TableHead>
                    <TableHead>Cabin</TableHead>
                    <TableHead>Seats</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell className="align-top font-mono text-sm font-semibold">
                        {booking.reference}
                      </TableCell>
                      <TableCell className="align-top">
                        {booking.passengers.length === 0 ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <ul className="flex flex-col gap-0.5">
                            {booking.passengers.map((passenger, index) => (
                              <li
                                key={`${booking.id}-${index}`}
                                className="break-words text-sm text-foreground"
                              >
                                {passenger.name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </TableCell>
                      <TableCell className="align-top text-sm">
                        {CABIN_LABELS[booking.cabinClass] ?? booking.cabinClass}
                      </TableCell>
                      <TableCell className="align-top font-mono text-sm tabular-nums">
                        {booking.seats.length > 0 ? booking.seats.join(', ') : '—'}
                      </TableCell>
                      <TableCell className="align-top">
                        <BookingStatusBadge status={booking.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {meta ? <PaginationBar meta={meta} onPageChange={setPage} /> : null}
    </div>
  );
}

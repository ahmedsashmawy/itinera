'use client';

import { AirplaneTiltIcon } from '@phosphor-icons/react';
import { formatInTimeZone, formatDuration } from '@/lib/format/dates';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { formatCalendarDate, localCalendarDate } from './calendar';

export interface FlightTimelineProps {
  departureUtc: string;
  arrivalUtc: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureTimeZone: string;
  arrivalTimeZone: string;
  durationMin: number;
  airlineName?: string;
  flightNumber?: string;
  /** Airport name shown under the departure IATA code, boarding-pass style. */
  departureName?: string;
  /** Airport name shown under the arrival IATA code, boarding-pass style. */
  arrivalName?: string;
  className?: string;
}

/**
 * `GEN-06`: every clock is rendered inside the airport's IANA zone, never as a
 * raw UTC instant, and each clock carries its zone abbreviation. The `+1d`
 * marker compares the two local calendar dates.
 *
 * TODO(P3): #265 publishes `FlightTimelineMeta` (and `AirportCombobox`) from
 * the P3 flight-detail lane. Once it is on `develop`, this local timeline is a
 * stub to delete and `FlightOptionCard` / `FlightReviewCard` / `BookingSummary`
 * should render P3's widget directly.
 */
export function FlightTimeline({
  departureUtc,
  arrivalUtc,
  departureAirportId,
  arrivalAirportId,
  departureTimeZone,
  arrivalTimeZone,
  durationMin,
  airlineName,
  flightNumber,
  departureName,
  arrivalName,
  className,
}: FlightTimelineProps) {
  const departureDate = localCalendarDate(departureUtc, departureTimeZone);
  const arrivalDate = localCalendarDate(arrivalUtc, arrivalTimeZone);
  const dayOffset = Math.max(0, daysBetween(departureDate, arrivalDate));

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {(airlineName || flightNumber) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {airlineName && <span className="font-medium text-foreground">{airlineName}</span>}
          {flightNumber && (
            <span className="font-mono tabular-nums text-muted-foreground">{flightNumber}</span>
          )}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-semibold leading-none tabular-nums text-foreground sm:text-2xl">
              {formatInTimeZone(departureUtc, departureTimeZone, 'time')}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {formatInTimeZone(departureUtc, departureTimeZone, 'shortTimeZone')}
            </span>
          </span>
          <span className="font-mono text-base font-semibold leading-tight text-foreground">
            {departureAirportId}
          </span>
          {departureName && (
            <span className="truncate text-xs text-muted-foreground">{departureName}</span>
          )}
          <span className="truncate text-[11px] text-muted-foreground">
            {formatCalendarDate(departureDate)}
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-center gap-1 px-1">
          <span className="text-xs font-medium text-muted-foreground">
            {formatDuration(durationMin)}
          </span>
          <span className="flex w-full min-w-16 items-center gap-1" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            <AirplaneTiltIcon weight="duotone" className="size-4 shrink-0 text-primary" />
            <span className="h-px flex-1 bg-border" />
          </span>
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Nonstop
          </span>
        </div>

        <div className="flex min-w-0 flex-col items-end gap-0.5 text-right">
          <span className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-semibold leading-none tabular-nums text-foreground sm:text-2xl">
              {formatInTimeZone(arrivalUtc, arrivalTimeZone, 'time')}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {formatInTimeZone(arrivalUtc, arrivalTimeZone, 'shortTimeZone')}
            </span>
            {dayOffset > 0 && (
              <Badge variant="outline" className="font-mono text-[10px] tabular-nums">
                +{dayOffset}d
              </Badge>
            )}
          </span>
          <span className="font-mono text-base font-semibold leading-tight text-foreground">
            {arrivalAirportId}
          </span>
          {arrivalName && (
            <span className="truncate text-xs text-muted-foreground">{arrivalName}</span>
          )}
          <span className="truncate text-[11px] text-muted-foreground">
            {formatCalendarDate(arrivalDate)}
          </span>
        </div>
      </div>
    </div>
  );
}

function daysBetween(start: string, end: string): number {
  const startMs = Date.parse(`${start}T00:00:00.000Z`);
  const endMs = Date.parse(`${end}T00:00:00.000Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.round((endMs - startMs) / 86_400_000);
}

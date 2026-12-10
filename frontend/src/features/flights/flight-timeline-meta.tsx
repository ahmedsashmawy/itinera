import { cn } from '@/lib/utils';
import { formatDuration, formatInTimeZone } from '@/lib/format/dates';

export interface FlightTimelineMetaProps {
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  departureTimeZone: string;
  arrivalTimeZone: string;
  durationMin: number;
}

interface AirportClockProps {
  airportId: string;
  utcIso: string;
  timeZone: string;
  label: 'Departure' | 'Arrival';
  align?: 'start' | 'end';
}

/**
 * GEN-06: one airport's wall clock, always rendered in that airport's IANA
 * zone from the stored UTC instant — never as a raw `Z` timestamp.
 */
function AirportClock({
  airportId,
  utcIso,
  timeZone,
  label,
  align = 'start',
}: AirportClockProps) {
  const time = formatInTimeZone(utcIso, timeZone, 'time');
  const date = formatInTimeZone(utcIso, timeZone, 'date');
  const zone = formatInTimeZone(utcIso, timeZone, 'shortTimeZone');

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1',
        align === 'end' ? 'items-end text-right' : 'items-start text-left',
      )}
    >
      <span className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        <span className="sr-only">{label} airport, </span>
        {label}
      </span>
      <span className="font-mono text-base font-semibold tracking-[0.14em] text-foreground">
        {airportId}
      </span>
      <time
        dateTime={utcIso}
        className="font-mono text-2xl font-semibold leading-none tabular-nums text-foreground sm:text-[1.75rem]"
      >
        {time}
      </time>
      <span className="text-xs leading-snug text-muted-foreground">
        {date}
        <span aria-hidden="true" className="hidden sm:inline">
          {' · '}
        </span>
        <span className="mt-0.5 block font-mono text-[0.7rem] sm:mt-0 sm:inline">{zone}</span>
      </span>
    </div>
  );
}

/**
 * GEN-06 shared timeline: local departure and arrival clocks for a flight,
 * the airborne duration, and each airport's IANA zone. Deliberately free of
 * client hooks and icon imports so both Server and Client Components can use it.
 */
export function FlightTimelineMeta({
  departureAirportId,
  arrivalAirportId,
  departureUtc,
  arrivalUtc,
  departureTimeZone,
  arrivalTimeZone,
  durationMin,
}: FlightTimelineMetaProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3 sm:gap-6">
      <AirportClock
        airportId={departureAirportId}
        utcIso={departureUtc}
        timeZone={departureTimeZone}
        label="Departure"
      />

      <div className="flex flex-col items-center gap-1.5 self-center px-1">
        <span className="whitespace-nowrap font-mono text-xs font-medium tabular-nums text-muted-foreground">
          {formatDuration(durationMin)}
        </span>
        <span aria-hidden="true" className="flex w-12 items-center sm:w-24">
          <span className="size-1 shrink-0 rounded-full bg-border" />
          <span className="h-px flex-1 bg-border" />
          <span className="size-1 shrink-0 rounded-full bg-border" />
        </span>
        <span className="text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground/80">
          nonstop
        </span>
      </div>

      <AirportClock
        airportId={arrivalAirportId}
        utcIso={arrivalUtc}
        timeZone={arrivalTimeZone}
        label="Arrival"
        align="end"
      />
    </div>
  );
}

'use client';

import * as React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SlidingPill } from '@/components/shared/motion-primitives';

interface SeatRow {
  seatNo: string;
  assigned: boolean;
}

interface CabinSeatMap {
  cabinId: string;
  cabinClass: string;
  capacity: number;
  seats: SeatRow[];
}

interface SeatMapResponse {
  cabins: CabinSeatMap[];
}

export interface SeatMapPickerProps {
  bookingId: string;
  segments: Array<{
    flightId: string;
    cabinId: string;
    cabinClass: string;
    departureAirportId?: string;
    arrivalAirportId?: string;
  }>;
  passengers: Array<{
    name: string;
    passengerType: 'adult' | 'child' | 'infant';
    seatNo?: string | null;
    seatAssignments?: Record<string, string>;
  }>;
  onAssigned?: () => void;
}

const SEAT_PATTERN = /^(\d+)([A-HJK])$/i;

/** Available / occupied / selected / current-passenger-seat legend kept in sync with the grid. */
const SEAT_STYLES = {
  available: 'border-border bg-card text-foreground hover:bg-surface-subtle hover:text-foreground',
  occupied: 'cursor-not-allowed border-transparent bg-muted text-muted-foreground line-through',
  selected: 'border-primary bg-primary text-primary-foreground',
  current: 'border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed',
} as const;

function segmentLabel(
  segment: SeatMapPickerProps['segments'][number],
  index: number,
): string {
  const route =
    segment.departureAirportId && segment.arrivalAirportId
      ? `${segment.departureAirportId} → ${segment.arrivalAirportId}`
      : `Flight ${index + 1}`;
  return `${route} · ${segment.cabinClass.replace(/_/g, ' ')}`;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return error instanceof Error ? error.message : 'The seat could not be assigned. Please try again.';
}

function detailList(error: unknown): string[] {
  if (!(error instanceof ApiRequestError)) return [];
  return error.details
    .map((detail) => (typeof detail.issue === 'string' ? detail.issue : ''))
    .filter(Boolean);
}

/** Seat numbers are row + letter (I is skipped), so group them into a real grid. */
function seatRows(seats: SeatRow[]): Array<{ row: number; seats: SeatRow[] }> {
  const grouped = new Map<number, SeatRow[]>();
  for (const seat of seats) {
    const match = SEAT_PATTERN.exec(seat.seatNo);
    if (!match) continue;
    const row = Number(match[1]);
    grouped.set(row, [...(grouped.get(row) ?? []), seat]);
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => a - b)
    .map(([row, seatsInRow]) => ({
      row,
      seats: [...seatsInRow].sort((a, b) => a.seatNo.localeCompare(b.seatNo)),
    }));
}

/**
 * FLT-28: the interactive seat map mounted on the traveller's flight booking.
 * The active segment supplies the exact cabin id — a return leg never reuses
 * the outbound cabin — and infants are excluded because they occupy no seat.
 */
export function SeatMapPicker({
  bookingId,
  segments,
  passengers,
  onAssigned,
}: SeatMapPickerProps) {
  const { redirectToLogin } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [activeSegment, setActiveSegment] = React.useState(0);
  const [passengerIndex, setPassengerIndex] = React.useState<number | null>(null);
  const [selectedSeat, setSelectedSeat] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);

  const segment = segments[activeSegment];
  const eligible = React.useMemo(
    () =>
      passengers
        .map((passenger, index) => ({ passenger, index }))
        .filter(({ passenger }) => passenger.passengerType !== 'infant'),
    [passengers],
  );
  const infantNames = React.useMemo(
    () => passengers.filter((p) => p.passengerType === 'infant').map((p) => p.name),
    [passengers],
  );
  const chosenIndex = eligible.some(({ index }) => index === passengerIndex)
    ? (passengerIndex as number)
    : (eligible[0]?.index ?? -1);
  const chosenPassenger = chosenIndex >= 0 ? passengers[chosenIndex] : undefined;

  const seatMap = useQuery<SeatMapResponse>({
    queryKey: ['flight-seat-map', segment?.flightId],
    queryFn: () =>
      apiFetch<SeatMapResponse>(
        `/api/flights/${encodeURIComponent(segment?.flightId ?? '')}/seats`,
      ),
    enabled: Boolean(segment?.flightId),
    staleTime: 30_000,
  });

  const cabin = seatMap.data?.cabins.find((row) => row.cabinId === segment?.cabinId);
  const rows = React.useMemo(() => seatRows(cabin?.seats ?? []), [cabin?.seats]);
  const columns = Math.max(1, ...rows.map(({ seats }) => seats.length));

  // The outbound seat is `seatNo`; later legs live in `seatAssignments[ cabinId ]`.
  const currentSeat =
    chosenPassenger?.seatAssignments?.[segment?.cabinId ?? ''] ??
    (activeSegment === 0 ? chosenPassenger?.seatNo ?? null : null);

  React.useEffect(() => {
    if (seatMap.error instanceof ApiRequestError && seatMap.error.status === 401) {
      redirectToLogin();
    }
  }, [seatMap.error, redirectToLogin]);

  const assign = useMutation({
    mutationFn: (seatNo: string) =>
      apiFetch(`/api/flight-bookings/${encodeURIComponent(bookingId)}/seat`, {
        method: 'PATCH',
        body: JSON.stringify({
          passengerIndex: chosenIndex,
          // Always the active leg's cabin, never segments[0] (round-trip trap).
          cabinId: segment?.cabinId,
          seatNo,
        }),
      }),
    onMutate: (seatNo) => {
      setMessage(null);
      setSelectedSeat(seatNo);
    },
    onSuccess: (_data, seatNo) => {
      toast.success(`Seat ${seatNo} assigned to ${chosenPassenger?.name ?? 'passenger'}.`);
      void seatMap.refetch();
      setSelectedSeat(null);
      onAssigned?.();
    },
    onError: (error) => {
      setSelectedSeat(null);
      if (error instanceof ApiRequestError) {
        if (error.status === 401) {
          redirectToLogin();
          return;
        }
        if (error.status === 409 && error.code === 'DUPLICATE') {
          setMessage('That seat was just taken. The map was refreshed; choose another seat.');
          toast.error('That seat is already taken.');
          void seatMap.refetch();
          return;
        }
        if (error.status === 409 && error.code === 'FLIGHT_NOT_BOOKABLE') {
          setMessage('This flight is no longer open for seat selection.');
          toast.error('This flight is no longer open for seat selection.');
          return;
        }
        if (error.status === 400 && error.code === 'VALIDATION_FAILED') {
          const details = detailList(error);
          setMessage(details.length ? details.join(' ') : errorMessage(error));
          toast.error(errorMessage(error));
          return;
        }
      }
      setMessage(errorMessage(error));
      toast.error(errorMessage(error));
    },
  });

  const changeSegment = (index: number) => {
    setActiveSegment(index);
    setPassengerIndex(null);
    setSelectedSeat(null);
    setMessage(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {segments.length > 1 ? (
        <Tabs
          value={String(activeSegment)}
          onValueChange={(value) => changeSegment(Number(value))}
        >
          <TabsList
            aria-label="Flight segment"
            className="flex h-auto w-full flex-wrap gap-1.5 border-0 bg-transparent p-0"
          >
            {segments.map((row, index) => (
              <TabsTrigger
                key={`${row.flightId}-${row.cabinId}-${index}`}
                value={String(index)}
                // Radix activates on mousedown/focus; keep plain click working
                // for pointer and test interactions as well.
                onClick={() => changeSegment(index)}
                className={cn(
                  'relative z-0 min-h-0 min-w-0 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-[background-color,color,box-shadow,transform] duration-150 hover:text-foreground active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-ring',
                  'data-[state=active]:border-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none',
                  shouldReduceMotion
                    ? 'data-[state=active]:bg-primary'
                    : 'data-[state=active]:bg-transparent',
                )}
              >
                {!shouldReduceMotion && activeSegment === index && (
                  <SlidingPill layoutId="seat-map-tab-pill" className="rounded-lg bg-primary" />
                )}
                {segmentLabel(row, index)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-64">
          <Label htmlFor="seat-passenger">Assign seat for</Label>
          <Select
            value={String(chosenIndex)}
            onValueChange={(value) => {
              setPassengerIndex(Number(value));
              setSelectedSeat(null);
              setMessage(null);
            }}
            disabled={eligible.length === 0 || assign.isPending}
          >
            <SelectTrigger id="seat-passenger" className="h-10 min-h-0 w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {eligible.map(({ passenger, index }) => (
                <SelectItem key={`${passenger.name}-${index}`} value={String(index)}>
                  {passenger.name} · {passenger.passengerType}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          {infantNames.length > 0
            ? `${infantNames.join(', ')} ${infantNames.length === 1 ? 'travels' : 'travel'} on an adult's lap. Infants do not occupy a seat and cannot be assigned one.`
            : 'Every traveler listed occupies their own seat.'}
        </p>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Seat map legend">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-3 rounded border', SEAT_STYLES.available)} />
          Available
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-3 rounded border', SEAT_STYLES.occupied)} />
          Occupied
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-3 rounded border', SEAT_STYLES.selected)} />
          Selected
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-3 rounded border', SEAT_STYLES.current)} />
          {chosenPassenger ? `${chosenPassenger.name}'s seat` : "Current passenger's seat"}
        </li>
      </ul>

      {message ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Seat not assigned</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      {seatMap.isPending ? <p className="text-sm text-muted-foreground">Loading the seat map…</p> : null}

      {seatMap.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Seat map could not be loaded</AlertTitle>
          <AlertDescription>{errorMessage(seatMap.error)}</AlertDescription>
        </Alert>
      ) : null}

      {seatMap.data && !cabin ? (
        <Alert>
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>No seat map for this cabin</AlertTitle>
          <AlertDescription>
            The airline has not published a seat map for this segment yet.
          </AlertDescription>
        </Alert>
      ) : null}

      {cabin && rows.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-xs text-muted-foreground">
            {cabin.capacity} seats in {cabin.cabinClass.replace(/_/g, ' ')} · row and letter, no I.
          </p>
          <div
            role="group"
            aria-label={`Seat map for ${cabin.cabinClass.replace(/_/g, ' ')}`}
            className="grid w-full max-w-md min-w-0 gap-1.5"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {rows.flatMap(({ row, seats }) =>
              seats.map((seat) => {
                const isCurrent = currentSeat?.toUpperCase() === seat.seatNo.toUpperCase();
                // The seat map marks the traveller's own seat as assigned too.
                // Show it as "your seat", not as a seat someone else took.
                const isOccupied = seat.assigned && !isCurrent;
                const isSelected = selectedSeat === seat.seatNo && assign.isPending;
                const state = isOccupied
                  ? 'occupied'
                  : isSelected
                    ? 'selected'
                    : isCurrent
                      ? 'your seat'
                      : 'available';
                return (
                  <button
                    key={`${row}-${seat.seatNo}`}
                    type="button"
                    disabled={isOccupied || isCurrent || assign.isPending || chosenIndex < 0}
                    aria-label={`Seat ${seat.seatNo}, ${state}`}
                    aria-pressed={isSelected}
                    onClick={() => assign.mutate(seat.seatNo)}
                    className={cn(
                      'flex h-9 min-w-0 items-center justify-center rounded-md border font-mono text-xs tabular-nums transition-[colors,transform] duration-150 [transition-timing-function:var(--ease-out)] enabled:active:scale-[0.94] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none',
                      isOccupied
                        ? SEAT_STYLES.occupied
                        : isSelected
                          ? SEAT_STYLES.selected
                          : isCurrent
                            ? SEAT_STYLES.current
                            : SEAT_STYLES.available,
                    )}
                  >
                    {seat.seatNo}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

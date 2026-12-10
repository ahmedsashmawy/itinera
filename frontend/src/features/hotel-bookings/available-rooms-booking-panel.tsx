'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { format, startOfToday } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import { useForm } from 'react-hook-form';
import {
  ArrowClockwiseIcon,
  ArrowRightIcon,
  BedIcon,
  CalendarBlankIcon,
  ClockCountdownIcon,
  LockKeyIcon,
  UsersIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { KiboCalendar } from '@/components/kibo/calendar';
import { EmptyState } from '@/components/shared/empty-state';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { ResendVerificationButton } from '@/features/auth/resend-verification-button';
import { CountStepper } from '@/features/hotel-search/count-stepper';
import {
  DEFAULT_GUESTS,
  DEFAULT_ROOMS,
  MAX_STAY_NIGHTS,
  PLATFORM_CURRENCY,
  isIsoDate,
  nightsBetween,
  parseIsoDate,
  toIsoDate,
} from '@/features/hotel-search/hotel-search-query';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PagedResponse } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney } from '@/lib/format/money';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { cn } from '@/lib/utils';
import {
  CHILD_MAX_AGE,
  buildHoldBody,
  findGuestProblems,
  guestTotals,
  hasGuestProblems,
  suggestedAdults,
  type AvailableRoom,
  type RoomSelection,
} from './room-guests';

export interface AvailableRoomsBookingPanelProps {
  hotelId: string;
  hotelName: string;
  isActive: boolean;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialRooms?: number;
}

type Notice =
  | { kind: 'unavailable'; message: string }
  | { kind: 'verify' }
  | { kind: 'error'; title: string; message: string; details: string[] };

/**
 * `CreateHotelBookingDto` field paths. The selection itself lives in state; this
 * form only receives the backend's `VALIDATION_FAILED` details through
 * `applyApiErrors` (`checkIn`, `checkOut`, `rooms`, `rooms[0].adults`, ...).
 */
interface HoldFormFields {
  hotelId: string;
  checkIn: string;
  checkOut: string;
  rooms: Array<{ roomId: string; adults: number; childAges: number[] }>;
}

/** First `message` in a react-hook-form error subtree (skipping DOM `ref`s). */
function firstErrorMessage(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const { message } = error as { message?: unknown };
  if (typeof message === 'string' && message) return message;
  for (const [key, value] of Object.entries(error)) {
    if (key === 'ref') continue;
    const nested = firstErrorMessage(value);
    if (nested) return nested;
  }
  return undefined;
}

const CHILD_AGE_OPTIONS = Array.from({ length: CHILD_MAX_AGE + 1 }, (_, age) => age);

function roomTypeLabel(type: string): string {
  const spaced = type.replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Room';
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * HTL-15 / HTL-16 / HTL-18 island mounted by P5 on `/hotels/[id]`.
 * Lists rooms free for every night of the chosen stay, lets the user pick one
 * or more and place adults and children (ages 0-17) in each, then holds them
 * together for 10 minutes (`POST /api/hotel-bookings`) and hands the hold to
 * P7's checkout at `/checkout/hotel/${id}`.
 */
export function AvailableRoomsBookingPanel({
  hotelId,
  hotelName,
  isActive,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  initialRooms,
}: AvailableRoomsBookingPanelProps) {
  const router = useRouter();
  const { user, isLoading: authLoading, redirectToLogin } = useAuth();
  const panelId = React.useId();
  const summaryRef = React.useRef<HTMLDivElement>(null);

  const [today] = React.useState(() => toIsoDate(startOfToday()));
  const [checkIn, setCheckIn] = React.useState(() =>
    isIsoDate(initialCheckIn) && initialCheckIn >= today ? initialCheckIn : '',
  );
  const [checkOut, setCheckOut] = React.useState(() =>
    isIsoDate(initialCheckOut) && checkIn && initialCheckOut > checkIn ? initialCheckOut : '',
  );
  const [datesOpen, setDatesOpen] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [selections, setSelections] = React.useState<RoomSelection[]>([]);
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [showProblems, setShowProblems] = React.useState(false);
  /** Bumped each time a hold attempt ends with problems, so `FormErrorSummary` takes focus. */
  const [attempts, setAttempts] = React.useState(0);
  /** Room ids in request order, to map `rooms[i]` server errors back to cards. */
  const [submittedRoomIds, setSubmittedRoomIds] = React.useState<string[]>([]);
  const holdForm = useForm<HoldFormFields>();
  const serverErrors = holdForm.formState.errors;
  const hasServerErrors = Object.keys(serverErrors).length > 0;

  const searchedGuests = initialGuests && initialGuests > 0 ? initialGuests : DEFAULT_GUESTS;
  const searchedRooms = initialRooms && initialRooms > 0 ? initialRooms : DEFAULT_ROOMS;
  const staySelected = isIsoDate(checkIn) && isIsoDate(checkOut) && checkOut > checkIn;
  const nights = nightsBetween(checkIn, checkOut);
  /** The backend rejects stays over MAX_STAY_NIGHTS, so don't list rooms for one. */
  const stayTooLong = staySelected && nights > MAX_STAY_NIGHTS;

  const roomsQuery = useQuery({
    queryKey: ['hotel-rooms-available', hotelId, checkIn, checkOut, page],
    queryFn: () => {
      const params = new URLSearchParams({ checkIn, checkOut, page: String(page) });
      return apiFetch<PagedResponse<AvailableRoom>>(
        `/api/hotels/${encodeURIComponent(hotelId)}/rooms/available?${params.toString()}`,
      );
    },
    enabled: isActive && staySelected && !stayTooLong,
    placeholderData: keepPreviousData,
  });

  const holdMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ id: string }>('/api/hotel-bookings', {
        method: 'POST',
        body: JSON.stringify(buildHoldBody(hotelId, checkIn, checkOut, selections)),
      }),
  });

  const problems = findGuestProblems(selections);
  const totals = guestTotals(selections);
  const totalMinor = selections.reduce((sum, s) => sum + s.room.totalStayPriceMinor, 0);
  const isTraveler = user?.role === 'user';
  const isNavigating = holdMutation.isSuccess;
  const busy = holdMutation.isPending || isNavigating;

  /** Server errors describe the request that failed; any edit makes them stale. */
  const clearServerErrors = () => {
    if (hasServerErrors) holdForm.clearErrors();
  };

  const changeDates = (range: DateRange | undefined) => {
    clearServerErrors();
    setCheckIn(range?.from ? toIsoDate(range.from) : '');
    setCheckOut(range?.to ? toIsoDate(range.to) : '');
    // Prices and free rooms depend on the dates, so a new stay starts a new selection.
    setSelections([]);
    setPage(1);
    setNotice(null);
    setShowProblems(false);
    if (range?.from && range.to && range.to > range.from) setDatesOpen(false);
  };

  const toggleRoom = (room: AvailableRoom, checked: boolean) => {
    clearServerErrors();
    setNotice(null);
    setSelections((current) =>
      checked
        ? current.some((s) => s.room.id === room.id)
          ? current
          : [...current, { room, adults: suggestedAdults(room, searchedGuests, current), childAges: [] }]
        : current.filter((s) => s.room.id !== room.id),
    );
  };

  const updateSelection = (roomId: string, update: (selection: RoomSelection) => RoomSelection) => {
    clearServerErrors();
    setSelections((current) => current.map((s) => (s.room.id === roomId ? update(s) : s)));
  };

  const setChildCount = (roomId: string, count: number) =>
    updateSelection(roomId, (s) => ({
      ...s,
      childAges:
        count > s.childAges.length
          ? [...s.childAges, ...Array.from({ length: count - s.childAges.length }, () => null)]
          : s.childAges.slice(0, count),
    }));

  /** ACC-10: return to this hotel with the stay the user picked. */
  const loginReturnPath = () => {
    const url = new URL(window.location.href);
    if (checkIn) url.searchParams.set('checkIn', checkIn);
    if (checkOut) url.searchParams.set('checkOut', checkOut);
    const placed = totals.adults + totals.children;
    url.searchParams.set('guests', String(placed > 0 ? placed : searchedGuests));
    url.searchParams.set('rooms', String(selections.length > 0 ? selections.length : searchedRooms));
    return `${url.pathname}${url.search}`;
  };

  const handleHold = async () => {
    if (!user) {
      redirectToLogin(loginReturnPath());
      return;
    }
    setNotice(null);
    holdForm.clearErrors();
    if (hasGuestProblems(problems)) {
      setShowProblems(true);
      setAttempts((count) => count + 1);
      summaryRef.current?.focus();
      return;
    }

    setSubmittedRoomIds(selections.map((s) => s.room.id));
    try {
      const hold = await holdMutation.mutateAsync();
      router.push(`/checkout/hotel/${encodeURIComponent(hold.id)}`);
    } catch (error) {
      if (!(error instanceof ApiRequestError)) {
        setNotice({
          kind: 'error',
          title: 'Could not hold these rooms',
          message: 'Check your connection and try again.',
          details: [],
        });
        return;
      }
      if (error.status === 401 || error.code === 'AUTH_REQUIRED') {
        redirectToLogin(loginReturnPath());
        return;
      }
      if (error.code === 'EMAIL_NOT_VERIFIED') {
        setNotice({ kind: 'verify' });
        return;
      }
      if (error.code === 'ROOM_UNAVAILABLE' || error.code === 'PROVIDER_DEACTIVATED') {
        setSelections([]);
        setNotice({
          kind: 'unavailable',
          message:
            error.code === 'PROVIDER_DEACTIVATED'
              ? `${hotelName} stopped taking bookings, so nothing was held.`
              : 'A room you picked was taken for at least one night, so nothing was held. The list below is refreshed; choose your rooms again.',
        });
        void roomsQuery.refetch();
        return;
      }
      // GEN-02: field details land on the dates, rooms and summary below; only
      // details without a field stay in the alert.
      const message = applyApiErrors(holdForm, error);
      setAttempts((count) => count + 1);
      setNotice({
        kind: 'error',
        title: error.code === 'VALIDATION_FAILED' ? 'Some booking details need a fix' : 'Could not hold these rooms',
        message,
        details: error.details
          .filter((d) => typeof d.issue === 'string' && typeof d.field !== 'string')
          .map((d) => String(d.issue)),
      });
    }
  };

  const dateProblem = stayTooLong
    ? `A stay can be at most ${MAX_STAY_NIGHTS} nights. Choose an earlier check-out.`
    : serverErrors.checkIn?.message
    ? `Check-in ${serverErrors.checkIn.message}`
    : serverErrors.checkOut?.message
      ? `Check-out ${serverErrors.checkOut.message}`
      : undefined;
  const serverReservationProblem = serverErrors.rooms?.message
    ? `Rooms ${serverErrors.rooms.message}`
    : serverErrors.hotelId?.message
      ? `Hotel ${serverErrors.hotelId.message}`
      : null;
  const reservationProblem = (showProblems ? problems.reservation : null) ?? serverReservationProblem;

  /** Live client rule first (it updates as the user fixes it), then the last server answer. */
  const roomProblem = (room: AvailableRoom): string | undefined => {
    if (showProblems && problems.rooms[room.id]) return problems.rooms[room.id];
    const index = submittedRoomIds.indexOf(room.id);
    const message = index < 0 ? undefined : firstErrorMessage(serverErrors.rooms?.[index]);
    return message ? `Room ${room.roomNumber}: ${message}` : undefined;
  };

  const headingId = `${panelId}-heading`;
  const selectedRange: DateRange = { from: parseIsoDate(checkIn), to: parseIsoDate(checkOut) };

  if (!isActive) {
    return (
      <section aria-labelledby={headingId} className="flex flex-col gap-4">
        <h2 id={headingId} className="font-display text-2xl font-semibold text-foreground">
          Rooms
        </h2>
        <Alert variant="warning">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>{hotelName} isn&apos;t taking bookings right now</AlertTitle>
          <AlertDescription>Existing reservations stay valid. Search for another stay in the meantime.</AlertDescription>
        </Alert>
      </section>
    );
  }

  const rooms = roomsQuery.data?.data ?? [];
  const offPageSelections = selections.filter((s) => !rooms.some((room) => room.id === s.room.id)).length;
  const roomProblemCount = selections.filter((s) => roomProblem(s.room)).length;
  // A selected room on another page can't show its red border, so name it in the alert.
  const offPageProblems = selections.flatMap((s) => {
    const problem = rooms.some((room) => room.id === s.room.id) ? undefined : roomProblem(s.room);
    if (!problem) return [];
    return [problem.startsWith('Room ') ? problem : `Room ${s.room.roomNumber}: ${problem}`];
  });
  const onPageProblemCount = roomProblemCount - offPageProblems.length;

  const summaryErrors: FormErrorSummaryItem[] = [];
  if (dateProblem) summaryErrors.push({ fieldId: `${panelId}-dates`, label: 'stay dates' });
  for (const room of rooms) {
    if (roomProblem(room)) summaryErrors.push({ fieldId: `${panelId}-${room.id}-select`, label: `room ${room.roomNumber}` });
  }
  if (reservationProblem) summaryErrors.push({ fieldId: `${panelId}-summary`, label: 'guests in this reservation' });

  return (
    <section aria-labelledby={headingId} className="@container flex flex-col gap-5">
      <div className="flex flex-col gap-3 @2xl:flex-row @2xl:items-end @2xl:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="font-display text-2xl font-semibold text-foreground">
            Choose your rooms
          </h2>
          <p className="text-sm text-muted-foreground">
            Only rooms free for every night of your stay are listed. Pick one or more and place your guests.
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 @2xl:w-80">
          <Label htmlFor={`${panelId}-dates`}>Stay dates</Label>
          <Popover open={datesOpen} onOpenChange={setDatesOpen}>
            <PopoverTrigger asChild>
              <Button
                id={`${panelId}-dates`}
                type="button"
                variant="outline"
                aria-invalid={Boolean(dateProblem) || undefined}
                aria-describedby={dateProblem ? `${panelId}-dates-error` : undefined}
                className={cn(
                  'w-full justify-start gap-2 border-input font-mono text-xs font-normal tabular-nums',
                  !selectedRange.from && 'text-muted-foreground',
                  dateProblem && 'border-status-danger',
                )}
              >
                <CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  {selectedRange.from && selectedRange.to
                    ? `${format(selectedRange.from, 'MMM d')} – ${format(selectedRange.to, 'MMM d, yyyy')} · ${plural(nights, 'night', 'nights')}`
                    : selectedRange.from
                      ? `${format(selectedRange.from, 'MMM d, yyyy')} – check-out?`
                      : 'Select stay dates'}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end" aria-label="Choose check-in and check-out dates">
              <KiboCalendar
                mode="range"
                resetOnSelect
                min={1}
                selected={selectedRange}
                defaultMonth={selectedRange.from}
                disabled={{ before: startOfToday() }}
                className="border-0 bg-transparent"
                onSelect={changeDates}
              />
            </PopoverContent>
          </Popover>
          {dateProblem && (
            <p id={`${panelId}-dates-error`} className="text-xs leading-snug text-status-danger">
              {dateProblem}
            </p>
          )}
        </div>
      </div>

      {notice?.kind === 'unavailable' && (
        <Alert variant="warning" role="alert">
          <ArrowClockwiseIcon aria-hidden="true" />
          <AlertTitle>Those rooms are no longer free</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      )}

      {!staySelected ? (
        <EmptyState
          headingAs="h3"
          icon={<CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-5" />}
          title="Pick your stay dates"
          description="Choose check-in and check-out to see which rooms are free for every night."
          actionLabel="Choose dates"
          onAction={() => setDatesOpen(true)}
        />
      ) : stayTooLong ? (
        <EmptyState
          headingAs="h3"
          icon={<CalendarBlankIcon aria-hidden="true" weight="duotone" className="size-5" />}
          title={`Stays are limited to ${MAX_STAY_NIGHTS} nights`}
          description={`You picked ${nights} nights. Choose an earlier check-out to see free rooms.`}
          actionLabel="Change dates"
          onAction={() => setDatesOpen(true)}
        />
      ) : roomsQuery.isError && !roomsQuery.data ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Rooms could not load</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{roomsQuery.error instanceof Error ? roomsQuery.error.message : 'Please try again.'}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void roomsQuery.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_19rem] @3xl:items-start">
          <div className="flex min-w-0 flex-col gap-3" aria-busy={roomsQuery.isFetching || undefined}>
            {roomsQuery.isPending ? (
              <div className="flex flex-col gap-3" aria-hidden="true">
                {[0, 1, 2].map((key) => (
                  <Skeleton key={key} className="h-32 w-full rounded-xl" />
                ))}
              </div>
            ) : rooms.length === 0 ? (
              <EmptyState
                headingAs="h3"
                icon={<BedIcon aria-hidden="true" weight="duotone" className="size-5" />}
                title="No rooms free for these dates"
                description="Every room is booked, held or closed on at least one night. Try other dates."
                actionLabel="Change dates"
                onAction={() => setDatesOpen(true)}
              />
            ) : (
              <ul className={cn('flex flex-col gap-3 transition-opacity', roomsQuery.isPlaceholderData && 'opacity-60')}>
                {rooms.map((room) => {
                  const selection = selections.find((s) => s.room.id === room.id);
                  return (
                    <li key={room.id}>
                      <RoomCard
                        idPrefix={`${panelId}-${room.id}`}
                        room={room}
                        nights={nights}
                        selection={selection}
                        problem={roomProblem(room)}
                        disabled={busy}
                        onToggle={(checked) => toggleRoom(room, checked)}
                        onAdultsChange={(adults) => updateSelection(room.id, (s) => ({ ...s, adults }))}
                        onChildrenChange={(count) => setChildCount(room.id, count)}
                        onChildAgeChange={(index, age) =>
                          updateSelection(room.id, (s) => ({
                            ...s,
                            childAges: s.childAges.map((current, i) => (i === index ? age : current)),
                          }))
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            {roomsQuery.data && <PaginationBar meta={roomsQuery.data.meta} onPageChange={setPage} />}
          </div>

          <aside
            id={`${panelId}-summary`}
            ref={summaryRef}
            tabIndex={-1}
            aria-labelledby={`${panelId}-summary-heading`}
            className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @3xl:sticky @3xl:top-24"
          >
            <h3 id={`${panelId}-summary-heading`} className="font-display text-lg font-semibold text-foreground">
              Your reservation
            </h3>
            <FormErrorSummary errors={summaryErrors} submitCount={attempts} headingAs="h3" />

            {selections.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No rooms selected yet. You searched for {plural(searchedRooms, 'room', 'rooms')} and{' '}
                {plural(searchedGuests, 'guest', 'guests')}.
              </p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {selections.map((s) => (
                  <li key={s.room.id} className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="font-medium text-foreground">
                        Room <span className="font-mono">{s.room.roomNumber}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {plural(s.adults, 'adult', 'adults')}
                        {s.childAges.length > 0 && `, ${plural(s.childAges.length, 'child', 'children')}`}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-foreground">
                      {formatMoney(s.room.totalStayPriceMinor, PLATFORM_CURRENCY)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {offPageSelections > 0 && (
              <p className="text-xs text-muted-foreground">
                {plural(offPageSelections, 'selected room is', 'selected rooms are')} on another page of the list.
              </p>
            )}

            <div className="flex items-end justify-between gap-3 border-t border-border pt-3">
              <div className="flex flex-col">
                <span className="text-xs text-muted-foreground">
                  Total for {plural(nights, 'night', 'nights')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <UsersIcon aria-hidden="true" className="size-3.5" />
                  {plural(totals.adults, 'adult', 'adults')}
                  {totals.children > 0 && `, ${plural(totals.children, 'child', 'children')}`}
                </span>
              </div>
              <AnimatedMoney
                amountMinor={totalMinor}
                currency={PLATFORM_CURRENCY}
                className="text-xl font-semibold text-foreground"
              />
            </div>

            {reservationProblem && (
              <p role="alert" className="text-sm text-status-danger">
                {reservationProblem}
              </p>
            )}
            {!reservationProblem && roomProblemCount > 0 && (
              <div role="alert" className="flex flex-col gap-1 text-sm text-status-danger">
                {onPageProblemCount > 0 && (
                  <p>Fix the guest details on the highlighted {onPageProblemCount === 1 ? 'room' : 'rooms'}.</p>
                )}
                {offPageProblems.length > 0 && (
                  <>
                    <p>{offPageProblems.length === 1 ? 'A selected room' : 'Selected rooms'} on another page of the list also need a fix:</p>
                    <ul className="list-disc pl-4 text-xs">
                      {offPageProblems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {notice?.kind === 'verify' && user && (
              <Alert variant="warning" role="alert">
                <WarningCircleIcon aria-hidden="true" />
                <AlertTitle>Verify your email to book</AlertTitle>
                <AlertDescription className="flex flex-col items-start gap-3">
                  <span>We sent a link to {user.email}. Open it, then hold your rooms again.</span>
                  <ResendVerificationButton email={user.email} />
                </AlertDescription>
              </Alert>
            )}
            {notice?.kind === 'error' && (
              <Alert variant="destructive">
                <WarningCircleIcon aria-hidden="true" />
                <AlertTitle>{notice.title}</AlertTitle>
                <AlertDescription>
                  <p>{notice.message}</p>
                  {notice.details.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-xs">
                      {notice.details.map((detail) => (
                        <li key={detail}>{detail}</li>
                      ))}
                    </ul>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {user && !isTraveler ? (
              <p className="rounded-md bg-surface-subtle p-3 text-sm text-muted-foreground">
                Booking is for traveler accounts. You&apos;re signed in as {user.role === 'admin' ? 'an admin' : 'a moderator'}.
              </p>
            ) : (
              <Button
                type="button"
                variant="accent"
                size="lg"
                className="w-full"
                disabled={busy || authLoading || selections.length === 0}
                onClick={() => void handleHold()}
              >
                {user ? <LockKeyIcon aria-hidden="true" data-icon="inline-start" /> : null}
                {busy
                  ? isNavigating
                    ? 'Opening checkout…'
                    : 'Holding rooms…'
                  : user
                    ? selections.length > 1
                      ? `Hold ${selections.length} rooms & pay`
                      : 'Hold room & pay'
                    : 'Sign in to book'}
                {!busy && <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />}
              </Button>
            )}
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ClockCountdownIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              All selected rooms are held together for 10 minutes while you pay. Nothing is charged until checkout.
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}

interface RoomCardProps {
  idPrefix: string;
  room: AvailableRoom;
  nights: number;
  selection: RoomSelection | undefined;
  problem: string | undefined;
  disabled: boolean;
  onToggle: (checked: boolean) => void;
  onAdultsChange: (adults: number) => void;
  onChildrenChange: (count: number) => void;
  onChildAgeChange: (index: number, age: number) => void;
}

function RoomCard({
  idPrefix,
  room,
  nights,
  selection,
  problem,
  disabled,
  onToggle,
  onAdultsChange,
  onChildrenChange,
  onChildAgeChange,
}: RoomCardProps) {
  const selected = Boolean(selection);
  const checkboxId = `${idPrefix}-select`;
  const children = selection?.childAges.length ?? 0;
  const adults = selection?.adults ?? 0;

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-xl border bg-card p-4 transition-[border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-out)]',
        problem
          ? 'border-status-danger'
          : selected
            ? 'border-primary shadow-[var(--shadow-card)]'
            : 'border-border',
      )}
    >
      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-start @lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Checkbox
            id={checkboxId}
            checked={selected}
            disabled={disabled}
            onCheckedChange={(checked) => onToggle(checked === true)}
            className="mt-0.5"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <Label htmlFor={checkboxId} className="cursor-pointer text-base font-semibold leading-snug">
              {roomTypeLabel(room.type)} · Room <span className="font-mono">{room.roomNumber}</span>
            </Label>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <BedIcon aria-hidden="true" className="size-4" />
                {plural(room.beds, 'bed', 'beds')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UsersIcon aria-hidden="true" className="size-4" />
                Sleeps {room.maxOccupancy}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-baseline justify-between gap-3 pl-7 @lg:flex-col @lg:items-end @lg:gap-0.5 @lg:pl-0">
          <span className="text-sm text-muted-foreground">
            <span className="font-mono text-foreground tabular-nums">
              {formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)}
            </span>{' '}
            / night
          </span>
          <span className="text-sm text-muted-foreground">
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatMoney(room.totalStayPriceMinor, PLATFORM_CURRENCY)}
            </span>{' '}
            for {plural(nights, 'night', 'nights')}
          </span>
        </div>
      </div>

      {selection && (
        <div className="flex flex-col gap-3 border-t border-border pt-3 pl-7">
          <div className="grid gap-3 @md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <span id={`${idPrefix}-adults-label`} className="text-sm font-medium leading-none text-foreground">
                Adults
              </span>
              <CountStepper
                id={`${idPrefix}-adults`}
                labelId={`${idPrefix}-adults-label`}
                noun={`adults in room ${room.roomNumber}`}
                value={adults}
                min={0}
                max={room.maxOccupancy - children}
                onChange={onAdultsChange}
                invalid={Boolean(problem)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span id={`${idPrefix}-children-label`} className="text-sm font-medium leading-none text-foreground">
                Children <span className="font-normal text-muted-foreground">(0–17)</span>
              </span>
              <CountStepper
                id={`${idPrefix}-children`}
                labelId={`${idPrefix}-children-label`}
                noun={`children in room ${room.roomNumber}`}
                value={children}
                min={0}
                max={room.maxOccupancy - adults}
                onChange={onChildrenChange}
                invalid={Boolean(problem)}
              />
            </div>
          </div>

          {children > 0 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium text-foreground">Age of each child</legend>
              <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
                {selection.childAges.map((age, index) => {
                  const ageId = `${idPrefix}-child-${index}`;
                  return (
                    <div key={index} className="flex min-w-0 flex-col gap-1">
                      <Label htmlFor={ageId} className="text-xs text-muted-foreground">
                        Child {index + 1}
                      </Label>
                      <Select
                        value={age === null ? undefined : String(age)}
                        onValueChange={(value) => onChildAgeChange(index, Number(value))}
                      >
                        <SelectTrigger
                          id={ageId}
                          aria-invalid={Boolean(problem) && age === null}
                          className={cn('font-mono tabular-nums', problem && age === null && 'border-status-danger')}
                        >
                          <SelectValue placeholder="Age" />
                        </SelectTrigger>
                        <SelectContent className="max-h-60">
                          {CHILD_AGE_OPTIONS.map((option) => (
                            <SelectItem key={option} value={String(option)} className="font-mono tabular-nums">
                              {option === 0 ? 'Under 1' : option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          {problem && (
            <p role="alert" className="text-sm text-status-danger">
              {problem}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

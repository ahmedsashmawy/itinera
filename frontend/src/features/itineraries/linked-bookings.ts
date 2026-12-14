import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PagedResponse } from '@/lib/api/types';
import type { ItineraryDay, LinkedBooking, LinkedBookingType } from './types';

/**
 * ITN-27. Candidate bookings are fetched in the browser (`apiFetch` over the
 * same-origin `/api` rewrites) because they are private to the signed-in user.
 * The pure helpers here keep the status filter, the already-linked exclusion
 * and the error classification testable without a component tree.
 */

export const LINKABLE_STATUSES = ['confirmed', 'completed'] as const;
/** Bound the four sequential group reads rather than walking unbounded pages. */
export const MAX_BOOKING_PAGES = 5;

export interface LinkableBooking {
  bookingType: LinkedBookingType;
  bookingId: string;
  label: string;
  /** Read-only hint for the picker; never sent with the link request. */
  amountMinor: number;
  detail?: string;
}

/** Flight list rows are keyed by `bookingId`; only these fields are needed. */
export type FlightCandidateRow = Pick<
  FlightBookingRowShape,
  'bookingId' | 'status' | 'totalMinor'
> &
  Partial<
    Pick<
      FlightBookingRowShape,
      'reference' | 'flightNumber' | 'airlineName' | 'departureUtc' | 'timeZone'
    >
  >;

/** Hotel list rows are keyed by `id` and nest the hotel name. */
export type HotelCandidateRow = Pick<HotelBookingRowShape, 'id' | 'status' | 'totalMinor'> &
  Partial<Pick<HotelBookingRowShape, 'reference' | 'hotel' | 'checkIn' | 'checkOut'>>;

interface FlightBookingRowShape {
  bookingId: string;
  reference?: string;
  status: string;
  flightNumber?: string;
  airlineName?: string;
  departureUtc?: string;
  timeZone?: string;
  totalMinor: number;
}

interface HotelBookingRowShape {
  id: string;
  reference?: string;
  status: string;
  hotel?: { name?: string };
  checkIn?: string;
  checkOut?: string;
  totalMinor: number;
}

export function isLinkableStatus(status: string | undefined): boolean {
  return status === 'confirmed' || status === 'completed';
}

function linkKey(bookingType: LinkedBookingType, bookingId: string): string {
  return `${bookingType}:${bookingId}`;
}

/**
 * Keep only confirmed/completed bookings, drop anything already linked (the
 * backend matches on type + id across *all* days) and de-duplicate the
 * upcoming/past reads, which can overlap around today.
 */
export function selectLinkableBookings(
  flights: FlightCandidateRow[],
  hotels: HotelCandidateRow[],
  linked: LinkedBooking[],
): LinkableBooking[] {
  const linkedKeys = new Set(
    linked.map((entry) => linkKey(entry.bookingType, entry.bookingId)),
  );
  const seen = new Set<string>();
  const result: LinkableBooking[] = [];

  const push = (entry: LinkableBooking) => {
    const key = linkKey(entry.bookingType, entry.bookingId);
    if (seen.has(key) || linkedKeys.has(key)) return;
    seen.add(key);
    result.push(entry);
  };

  for (const row of flights) {
    if (!isLinkableStatus(row.status)) continue;
    const detail = [row.airlineName, row.flightNumber].filter(Boolean).join(' · ');
    push({
      bookingType: 'flight',
      bookingId: row.bookingId,
      label: row.reference || (row.flightNumber ? `Flight ${row.flightNumber}` : 'Flight booking'),
      amountMinor: row.totalMinor,
      detail: detail || undefined,
    });
  }

  for (const row of hotels) {
    if (!isLinkableStatus(row.status)) continue;
    push({
      bookingType: 'hotel',
      bookingId: row.id,
      label: row.reference || row.hotel?.name || 'Hotel booking',
      amountMinor: row.totalMinor,
      detail:
        row.checkIn && row.checkOut ? `${row.checkIn} → ${row.checkOut}` : undefined,
    });
  }

  return result;
}

async function loadGroup<T>(resource: 'flight-bookings' | 'hotel-bookings', group: string) {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_BOOKING_PAGES; page += 1) {
    const result = await apiFetch<PagedResponse<T>>(
      `/api/${resource}?${new URLSearchParams({ group, page: String(page) }).toString()}`,
    );
    rows.push(...(result?.data ?? []));
    if (!result?.meta || result.meta.totalPages <= page) break;
  }
  return rows;
}

/** Four reads: flight/hotel × upcoming/past. 401 propagates to the island. */
export async function loadBookingCandidates(): Promise<{
  flights: FlightCandidateRow[];
  hotels: HotelCandidateRow[];
}> {
  const [upcomingFlights, pastFlights, upcomingHotels, pastHotels] = await Promise.all([
    loadGroup<FlightCandidateRow>('flight-bookings', 'upcoming'),
    loadGroup<FlightCandidateRow>('flight-bookings', 'past'),
    loadGroup<HotelCandidateRow>('hotel-bookings', 'upcoming'),
    loadGroup<HotelCandidateRow>('hotel-bookings', 'past'),
  ]);
  return {
    flights: [...upcomingFlights, ...pastFlights],
    hotels: [...upcomingHotels, ...pastHotels],
  };
}

export type LinkErrorKind =
  | 'validation'
  | 'version_conflict'
  | 'auth'
  | 'not_found'
  | 'unknown';

export function classifyLinkError(error: unknown): LinkErrorKind {
  if (!(error instanceof ApiRequestError)) return 'unknown';
  if (error.status === 401 || error.code === 'AUTH_REQUIRED') return 'auth';
  if (error.status === 400 && error.code === 'VALIDATION_FAILED') return 'validation';
  if (error.status === 409 && error.code === 'VERSION_CONFLICT') return 'version_conflict';
  if (error.status === 404) return 'not_found';
  return 'unknown';
}

export interface DisplayLinkedBooking extends LinkedBooking {
  dayId: string;
  dayOrder: number;
  label: string;
  detail?: string;
}

/** Flatten day-nested links for a list, labelling them from the fetched bookings. */
export function flattenLinkedBookings(
  days: ItineraryDay[],
  candidates: LinkableBooking[],
): DisplayLinkedBooking[] {
  const labels = new Map(
    candidates.map((entry) => [linkKey(entry.bookingType, entry.bookingId), entry]),
  );
  return days.flatMap((day) =>
    day.linkedBookings.map((link) => {
      const matched = labels.get(linkKey(link.bookingType, link.bookingId));
      return {
        ...link,
        dayId: day._id,
        dayOrder: day.order,
        label: matched?.label ?? `Booking ${link.bookingId.slice(-6)}`,
        detail: matched?.detail,
      };
    }),
  );
}

/** ITN-14 / PAY-04: the platform-currency subtotal the server added to `activities.actualMinor`. */
export function linkedBookingsSubtotal(days: ItineraryDay[]): number {
  return days.reduce(
    (sum, day) => sum + day.linkedBookings.reduce((daySum, link) => daySum + link.amountMinor, 0),
    0,
  );
}

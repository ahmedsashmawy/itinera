import type { BookingGroup } from './my-bookings-types';

/**
 * `/bookings` URL contract: one tab, one group and one page, all optional.
 * Parsing lives apart from the page so every link builder and the server
 * component agree, and so the clamps are unit-testable without React.
 */

export const BOOKING_TABS = ['flights', 'hotels'] as const;
export type BookingTab = (typeof BOOKING_TABS)[number];

export const BOOKING_GROUPS = ['upcoming', 'past', 'cancelled'] as const;

/** A page number is a list cursor, not a passenger count: keep it wide. */
export const MAX_BOOKING_PAGE = 1_000_000;

export interface BookingsParams {
  tab: BookingTab;
  group: BookingGroup;
  page: number;
}

export type BookingsSearchParams = Record<string, string | string[] | undefined>;

function readSingle(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

/** Clamp to `[1, MAX_BOOKING_PAGE]`; anything unparseable falls back to 1. */
export function readBookingPage(value: string | string[] | undefined): number {
  const raw = readSingle(value);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return 1;
  const whole = Math.trunc(parsed);
  if (whole < 1) return 1;
  return Math.min(whole, MAX_BOOKING_PAGE);
}

export function parseBookingsParams(searchParams: BookingsSearchParams = {}): BookingsParams {
  const tab = readSingle(searchParams.tab);
  const group = readSingle(searchParams.group);

  return {
    tab: tab === 'hotels' ? 'hotels' : 'flights',
    group: (BOOKING_GROUPS as readonly string[]).includes(group ?? '')
      ? (group as BookingGroup)
      : 'upcoming',
    page: readBookingPage(searchParams.page),
  };
}

/**
 * Canonical `/bookings` href. Defaults (flights / upcoming / page 1) are
 * omitted so the clean path stays `/bookings` for bookmarks; a non-default
 * group or page is always written explicitly.
 */
export function bookingsHref({
  tab = 'flights',
  group = 'upcoming',
  page = 1,
}: Partial<BookingsParams> = {}): string {
  const query = new URLSearchParams();
  if (tab !== 'flights') query.set('tab', tab);
  if (group !== 'upcoming') query.set('group', group);
  if (page > 1) query.set('page', String(page));
  const suffix = query.toString();
  return suffix ? `/bookings?${suffix}` : '/bookings';
}

export function flightBookingDetailHref(bookingId: string): string {
  return `/bookings/flights/${encodeURIComponent(bookingId)}`;
}

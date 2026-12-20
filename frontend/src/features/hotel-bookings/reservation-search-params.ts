import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';
import { isIsoDate } from '@/lib/format/dates';
import { BOOKING_STATUSES, type ReservationFilters } from './hotel-booking-model';

/**
 * HTL-22 URL contract for `/moderator/hotel/reservations`. The keys are the
 * backend's `HotelReservationsQueryDto` keys (`status`, `from`, `to`, `page`).
 * Imported from `nuqs/server` so the page and the client filters share them.
 */
export const reservationParsers = {
  status: parseAsStringLiteral(BOOKING_STATUSES),
  from: parseAsString,
  to: parseAsString,
  page: parseAsInteger,
};

export const loadReservationParams = createLoader(reservationParsers);

/** `YYYY-MM-DD` that names a real day: `2027-02-30` and `2027-13-01` are rejected (the backend would 400). */
export const isCalendarDate = isIsoDate;

/** Drops malformed or impossible dates, a reversed range and bad pages before they reach the backend. */
export function normalizeReservationFilters(raw: {
  status: ReservationFilters['status'];
  from: string | null;
  to: string | null;
  page: number | null;
}): ReservationFilters {
  let from = isCalendarDate(raw.from) ? raw.from : null;
  let to = isCalendarDate(raw.to) ? raw.to : null;
  if (from && to && from > to) [from, to] = [to, from];
  return {
    status: raw.status ?? null,
    from,
    to,
    page: raw.page && raw.page > 0 ? Math.floor(raw.page) : 1,
  };
}

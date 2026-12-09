import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';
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

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `YYYY-MM-DD` that names a real day: `2027-02-30` and `2027-13-01` are rejected (the backend would 400). */
export function isCalendarDate(value: string | null | undefined): value is string {
  const match = value ? ISO_DATE.exec(value) : null;
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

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

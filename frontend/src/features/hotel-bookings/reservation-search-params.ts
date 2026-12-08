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

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Drops malformed dates, a reversed range and bad pages before they reach the backend. */
export function normalizeReservationFilters(raw: {
  status: ReservationFilters['status'];
  from: string | null;
  to: string | null;
  page: number | null;
}): ReservationFilters {
  let from = raw.from && ISO_DATE.test(raw.from) ? raw.from : null;
  let to = raw.to && ISO_DATE.test(raw.to) ? raw.to : null;
  if (from && to && from > to) [from, to] = [to, from];
  return {
    status: raw.status ?? null,
    from,
    to,
    page: raw.page && raw.page > 0 ? Math.floor(raw.page) : 1,
  };
}

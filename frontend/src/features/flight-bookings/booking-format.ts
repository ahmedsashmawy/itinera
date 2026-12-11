import { formatInTimeZone } from '@/lib/format/dates';
import type {
  BookingGroup,
  BookingType,
  CabinClass,
  PassengerType,
  RefundStatus,
} from './my-bookings-types';

/**
 * FLT-25 / FLT-26 display vocabulary. One table per wire enum, so a list row, a
 * detail card and the cancel dialog can never disagree about a label.
 */

const BOOKING_TYPE_LABELS: Record<BookingType, string> = {
  one_way: 'One way',
  round_trip: 'Round trip',
};

const CABIN_CLASS_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
};

const PASSENGER_TYPE_LABELS: Record<PassengerType, string> = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
};

const GROUP_LABELS: Record<BookingGroup, string> = {
  upcoming: 'Upcoming',
  past: 'Past',
  cancelled: 'Cancelled',
};

const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  pending: 'Refund pending',
  refunded: 'Refunded',
  failed: 'Refund failed',
};

function humanize(value: string): string {
  return value.replaceAll('_', ' ');
}

export function bookingTypeLabel(value: string | null | undefined): string {
  return BOOKING_TYPE_LABELS[value as BookingType] ?? humanize(value ?? 'Booking');
}

export function cabinClassLabel(value: string | null | undefined): string {
  if (!value) return 'Cabin';
  return CABIN_CLASS_LABELS[value as CabinClass] ?? humanize(value);
}

export function passengerTypeLabel(value: string | null | undefined): string {
  return PASSENGER_TYPE_LABELS[value as PassengerType] ?? humanize(value ?? 'Passenger');
}

export function bookingGroupLabel(value: BookingGroup): string {
  return GROUP_LABELS[value] ?? humanize(value);
}

export function refundStatusLabel(value: string | null | undefined): string {
  if (!value) return 'Refund pending';
  return REFUND_STATUS_LABELS[value as RefundStatus] ?? humanize(value);
}

/**
 * A 0% tier records no refund row, so `refundStatus` is intentionally absent.
 * That means "no refund", not "pending" (FLT-26 / GEN-11).
 */
export function refundStatusLabelFor(
  refundMinor: number,
  status: string | null | undefined,
): string {
  if (!status && refundMinor <= 0) return 'No refund';
  return refundStatusLabel(status);
}

/** A missing instant renders an em dash, never an empty cell. */
export function formatBookingInstant(
  utcIso: string | null | undefined,
  timeZone = 'UTC',
  variant: 'time' | 'datetime' | 'date' | 'shortTimeZone' = 'datetime',
): string {
  if (!utcIso) return '—';
  return formatInTimeZone(utcIso, timeZone, variant);
}

/**
 * GEN-06: booking lifecycle instants are not airport clocks, but they still
 * need an explicit zone label. Date + time + short zone reads clearly and
 * never exposes a bare `Z` string.
 */
export function formatBookingTimestamp(
  utcIso: string | null | undefined,
  timeZone = 'UTC',
): string {
  if (!utcIso) return '—';
  return `${formatBookingInstant(utcIso, timeZone, 'date')} · ${formatBookingInstant(utcIso, timeZone, 'time')} ${formatBookingInstant(utcIso, timeZone, 'shortTimeZone')}`;
}

export function routeLabel(
  departureAirportId?: string | null,
  arrivalAirportId?: string | null,
): string {
  const from = departureAirportId || '—';
  const to = arrivalAirportId || '—';
  return `${from} → ${to}`;
}

/** `3 bags · 2 extra` for a passenger row. */
export function extraBagsLabel(extraBags?: Array<{ weightKg: number }> | null): string {
  const bags = extraBags?.filter((bag) => Number.isFinite(bag.weightKg)) ?? [];
  if (bags.length === 0) return 'None';
  const weight = bags.reduce((total, bag) => total + bag.weightKg, 0);
  return `${bags.length} · ${weight} kg`;
}

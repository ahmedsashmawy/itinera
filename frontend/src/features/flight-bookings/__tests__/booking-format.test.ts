import { describe, expect, it } from 'vitest';
import {
  bookingGroupLabel,
  bookingTypeLabel,
  cabinClassLabel,
  extraBagsLabel,
  formatBookingInstant,
  formatBookingTimestamp,
  passengerTypeLabel,
  refundStatusLabel,
  refundStatusLabelFor,
  routeLabel,
} from '../booking-format';

describe('booking display labels', () => {
  it('uses readable names for the wire enums', () => {
    expect(bookingTypeLabel('one_way')).toBe('One way');
    expect(bookingTypeLabel('round_trip')).toBe('Round trip');
    expect(cabinClassLabel('premium_economy')).toBe('Premium economy');
    expect(passengerTypeLabel('infant')).toBe('Infant');
    expect(bookingGroupLabel('upcoming')).toBe('Upcoming');
    expect(bookingGroupLabel('cancelled')).toBe('Cancelled');
  });

  it('humanizes unknown values instead of showing snake_case', () => {
    expect(cabinClassLabel('some_new_cabin')).toBe('some new cabin');
    expect(bookingTypeLabel(undefined)).toBe('Booking');
    expect(cabinClassLabel(undefined)).toBe('Cabin');
  });

  it('labels every refund status P7 can record', () => {
    expect(refundStatusLabel('pending')).toBe('Refund pending');
    expect(refundStatusLabel('refunded')).toBe('Refunded');
    expect(refundStatusLabel('failed')).toBe('Refund failed');
    expect(refundStatusLabel(undefined)).toBe('Refund pending');
    expect(refundStatusLabel('surprise')).toBe('surprise');
  });

  it('does not call a missing status on a zero-refund tier "pending"', () => {
    expect(refundStatusLabelFor(0, undefined)).toBe('No refund');
    expect(refundStatusLabelFor(0, null)).toBe('No refund');
    expect(refundStatusLabelFor(0, 'refunded')).toBe('Refunded');
    expect(refundStatusLabelFor(100, undefined)).toBe('Refund pending');
  });

  it('formats instants in the supplied zone with an em dash fallback', () => {
    expect(formatBookingInstant('2026-12-11T08:30:00Z', 'UTC', 'time')).toBe('08:30');
    expect(formatBookingInstant(undefined)).toBe('—');
  });

  it('labels lifecycle instants with their zone, not a bare Z string', () => {
    const cairo = formatBookingTimestamp('2026-12-11T08:30:00Z', 'Africa/Cairo');
    expect(cairo).toContain('GMT+2');
    expect(formatBookingTimestamp('2026-12-11T08:30:00Z')).toContain('UTC');
    expect(formatBookingTimestamp(undefined)).toBe('—');
  });

  it('renders routes and extra bags compactly', () => {
    expect(routeLabel('CAI', 'JFK')).toBe('CAI → JFK');
    expect(routeLabel(undefined, undefined)).toBe('— → —');
    expect(extraBagsLabel()).toBe('None');
    expect(extraBagsLabel([{ weightKg: 23 }, { weightKg: 20 }])).toBe('2 · 43 kg');
  });
});

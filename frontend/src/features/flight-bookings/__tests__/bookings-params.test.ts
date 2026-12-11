import { describe, expect, it } from 'vitest';
import {
  MAX_BOOKING_PAGE,
  bookingsHref,
  flightBookingDetailHref,
  parseBookingsParams,
  readBookingPage,
} from '../bookings-params';

describe('booking list URL params', () => {
  it('defaults to the flights tab, upcoming group and page 1', () => {
    expect(parseBookingsParams({})).toEqual({ tab: 'flights', group: 'upcoming', page: 1 });
  });

  it('reads the tab and group as URL state', () => {
    expect(parseBookingsParams({ tab: 'hotels', group: 'past' })).toEqual({
      tab: 'hotels',
      group: 'past',
      page: 1,
    });
    expect(parseBookingsParams({ tab: 'flights', group: 'cancelled', page: '3' })).toEqual({
      tab: 'flights',
      group: 'cancelled',
      page: 3,
    });
  });

  it('falls back when an enum is unknown or repeated', () => {
    expect(parseBookingsParams({ tab: 'admin', group: 'deleted' })).toEqual({
      tab: 'flights',
      group: 'upcoming',
      page: 1,
    });
    expect(parseBookingsParams({ group: ['past', 'cancelled'], tab: ['hotels', 'flights'] })).toEqual({
      tab: 'hotels',
      group: 'past',
      page: 1,
    });
  });

  it('clamps pages to [1, 1000000] instead of the passenger cap of 9', () => {
    expect(readBookingPage('12')).toBe(12);
    expect(readBookingPage('42')).toBe(42);
    expect(readBookingPage('0')).toBe(1);
    expect(readBookingPage('-4')).toBe(1);
    expect(readBookingPage('abc')).toBe(1);
    expect(readBookingPage(undefined)).toBe(1);
    expect(readBookingPage(String(MAX_BOOKING_PAGE + 1))).toBe(MAX_BOOKING_PAGE);
    expect(readBookingPage(['7', '9'])).toBe(7);
    expect(parseBookingsParams({ page: '42' }).page).toBe(42);
  });

  it('builds canonical hrefs that preserve tab, group and page', () => {
    expect(bookingsHref()).toBe('/bookings');
    expect(bookingsHref({ tab: 'hotels' })).toBe('/bookings?tab=hotels');
    expect(bookingsHref({ group: 'past', page: 2 })).toBe('/bookings?group=past&page=2');
    expect(bookingsHref({ tab: 'flights', group: 'cancelled', page: 3 })).toBe(
      '/bookings?group=cancelled&page=3',
    );
  });

  it('encodes a booking id in the detail link', () => {
    expect(flightBookingDetailHref('abc123')).toBe('/bookings/flights/abc123');
    expect(flightBookingDetailHref('a b/c')).toBe('/bookings/flights/a%20b%2Fc');
  });
});

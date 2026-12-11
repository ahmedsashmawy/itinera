import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { linkBooking, unlinkBooking } from '../api';
import {
  MAX_BOOKING_PAGES,
  classifyLinkError,
  flattenLinkedBookings,
  linkedBookingsSubtotal,
  loadBookingCandidates,
  selectLinkableBookings,
} from '../linked-bookings';
import type { ItineraryDay, LinkedBooking } from '../types';

const apiFetchMock = vi.hoisted(() =>
  vi.fn<(path: string, init?: RequestInit) => Promise<unknown>>(async () => ({})),
);
vi.mock('@/lib/api/client', () => ({ apiFetch: apiFetchMock }));

const linked = (bookingType: LinkedBooking['bookingType'], bookingId: string): LinkedBooking => ({
  _id: `subdocument-${bookingId}`,
  bookingType,
  bookingId,
  amountMinor: 12345,
  currency: 'USD',
});

const day = (order: number, links: LinkedBooking[]): ItineraryDay => ({
  _id: `day-${order}`,
  order,
  cityId: 'cairo',
  activities: [],
  budgets: [],
  linkedBookings: links,
  dayDate: `2026-12-${String(order).padStart(2, '0')}`,
});

const flights = [
  {
    bookingId: 'flight-confirmed',
    status: 'confirmed',
    totalMinor: 45000,
    reference: 'ABC123',
    flightNumber: 'MS123',
    airlineName: 'EgyptAir',
  },
  { bookingId: 'flight-completed', status: 'completed', totalMinor: 20000 },
  { bookingId: 'flight-pending', status: 'pending_payment', totalMinor: 100 },
  { bookingId: 'flight-cancelled', status: 'cancelled', totalMinor: 100 },
  { bookingId: 'flight-expired', status: 'expired', totalMinor: 100 },
];

const hotels = [
  {
    id: 'hotel-confirmed',
    status: 'confirmed',
    totalMinor: 60000,
    reference: 'HTL999',
    hotel: { name: 'Cairo Hilton' },
    checkIn: '2026-12-01',
    checkOut: '2026-12-04',
  },
  { id: 'hotel-pending', status: 'pending_payment', totalMinor: 100 },
  { id: 'hotel-cancelled', status: 'cancelled', totalMinor: 100 },
];

describe('selectLinkableBookings (ITN-27)', () => {
  it('keeps only confirmed/completed bookings and labels them', () => {
    const result = selectLinkableBookings(flights, hotels, []);

    expect(result.map((entry) => entry.bookingId)).toEqual([
      'flight-confirmed',
      'flight-completed',
      'hotel-confirmed',
    ]);
    expect(result[0]).toMatchObject({
      bookingType: 'flight',
      label: 'ABC123',
      detail: 'EgyptAir · MS123',
      amountMinor: 45000,
    });
    expect(result[2]).toMatchObject({
      bookingType: 'hotel',
      label: 'HTL999',
      detail: '2026-12-01 → 2026-12-04',
      amountMinor: 60000,
    });
  });

  it('excludes already-linked type+id pairs across every day', () => {
    const result = selectLinkableBookings(
      flights,
      hotels,
      [linked('flight', 'flight-confirmed'), linked('hotel', 'hotel-confirmed')],
    );
    expect(result.map((entry) => entry.bookingId)).toEqual(['flight-completed']);
  });

  it('does not exclude the same id of a different booking type', () => {
    const result = selectLinkableBookings(flights, [], [linked('hotel', 'flight-confirmed')]);
    expect(result.map((entry) => entry.bookingId)).toContain('flight-confirmed');
  });

  it('de-duplicates overlapping upcoming and past reads', () => {
    const result = selectLinkableBookings([...flights, flights[0]!], [], []);
    expect(result.filter((entry) => entry.bookingId === 'flight-confirmed')).toHaveLength(1);
  });
});

describe('ITN-27 link / unlink requests', () => {
  beforeEach(() => apiFetchMock.mockReset());

  it('posts exactly { dayId, bookingType, bookingId } — never an amount', async () => {
    apiFetchMock.mockResolvedValue({ _id: 'itinerary-1' });
    const input = { dayId: 'day-1', bookingType: 'hotel' as const, bookingId: 'hotel-confirmed' };

    await linkBooking('itinerary-1', input);

    expect(apiFetchMock).toHaveBeenCalledWith('/api/itineraries/itinerary-1/bookings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const [, init] = apiFetchMock.mock.calls[0]!;
    expect(Object.keys(JSON.parse(String(init?.body)))).toEqual([
      'dayId',
      'bookingType',
      'bookingId',
    ]);
  });

  it('unlinks with link.bookingId, never the subdocument _id', async () => {
    apiFetchMock.mockResolvedValue({ _id: 'itinerary-1' });
    const link = linked('flight', 'booking-abc123');

    await unlinkBooking('itinerary-1', link.bookingId);

    expect(apiFetchMock).toHaveBeenCalledWith(
      '/api/itineraries/itinerary-1/bookings/booking-abc123',
      { method: 'DELETE' },
    );
    const [path] = apiFetchMock.mock.calls[0]!;
    expect(path).not.toContain(link._id);
  });
});

describe('loadBookingCandidates', () => {
  beforeEach(() => apiFetchMock.mockReset());

  it('reads both groups for both booking types and paginates past page 1', async () => {
    apiFetchMock.mockImplementation(async (path) => {
      const url = new URL(path, 'https://local.test');
      const group = url.searchParams.get('group');
      const page = Number(url.searchParams.get('page'));
      return {
        data: [{ bookingId: `${group}-${page}`, id: `${group}-${page}`, status: 'confirmed', totalMinor: 1 }],
        meta: { page, limit: 10, total: 20, totalPages: 2 },
      };
    });

    const result = await loadBookingCandidates();

    expect(apiFetchMock).toHaveBeenCalledTimes(8);
    expect(apiFetchMock).toHaveBeenCalledWith('/api/flight-bookings?group=upcoming&page=1');
    expect(apiFetchMock).toHaveBeenCalledWith('/api/flight-bookings?group=past&page=2');
    expect(apiFetchMock).toHaveBeenCalledWith('/api/hotel-bookings?group=upcoming&page=1');
    expect(apiFetchMock).toHaveBeenCalledWith('/api/hotel-bookings?group=past&page=2');
    expect(result.flights).toHaveLength(4);
    expect(result.hotels).toHaveLength(4);
  });

  it('caps each group read at MAX_BOOKING_PAGES', async () => {
    apiFetchMock.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 10, total: 1000, totalPages: 999 },
    });

    await loadBookingCandidates();

    expect(apiFetchMock).toHaveBeenCalledTimes(4 * MAX_BOOKING_PAGES);
  });
});

describe('classifyLinkError', () => {
  const error = (statusCode: number, code: string) =>
    new ApiRequestError({ statusCode, error: code, message: code, details: [] });

  it('maps the backend matrix to actionable kinds', () => {
    expect(classifyLinkError(error(400, 'VALIDATION_FAILED'))).toBe('validation');
    expect(classifyLinkError(error(409, 'VERSION_CONFLICT'))).toBe('version_conflict');
    expect(classifyLinkError(error(401, 'AUTH_REQUIRED'))).toBe('auth');
    expect(classifyLinkError(error(404, 'NOT_FOUND'))).toBe('not_found');
    expect(classifyLinkError(new Error('offline'))).toBe('unknown');
  });
});

describe('linked booking display helpers', () => {
  it('flattens day-nested links with their day assignment and booking label', () => {
    const days = [day(1, [linked('flight', 'flight-confirmed')]), day(2, [])];
    const result = flattenLinkedBookings(days, selectLinkableBookings(flights, [], []));

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      dayId: 'day-1',
      dayOrder: 1,
      bookingId: 'flight-confirmed',
      label: 'ABC123',
      amountMinor: 12345,
    });
  });

  it('sums linked amounts in USD minor units', () => {
    const days = [
      day(1, [linked('flight', 'a'), linked('hotel', 'b')]),
      day(2, [linked('hotel', 'c')]),
    ];
    expect(linkedBookingsSubtotal(days)).toBe(12345 * 3);
  });
});

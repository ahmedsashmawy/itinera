import { describe, expect, it } from 'vitest';
import {
  buildReviewCreate,
  buildReviewPatch,
  canReview,
  formatCalendarDate,
  holdSecondsLeft,
  canReplyToReview,
  isHotelModerator,
  reservationsQuery,
  roomNumbers,
  type HotelReview,
  REFUND_STATUS_LABELS,
} from '../hotel-booking-model';
import { normalizeReservationFilters } from '../reservation-search-params';

const REVIEW: HotelReview = {
  id: 'r1',
  hotelId: 'h1',
  bookingId: 'b1',
  userId: 'u1',
  author: 'Nour Hassan',
  rating: 4,
  comment: 'Lovely view',
  createdAt: '2027-01-01T00:00:00.000Z',
};

describe('review bodies (HTL-23)', () => {
  it('leaves an empty comment out of a new review', () => {
    expect(buildReviewCreate({ rating: 5, comment: '   ' })).toEqual({ rating: 5 });
    expect(buildReviewCreate({ rating: 3, comment: ' Quiet rooms ' })).toEqual({ rating: 3, comment: 'Quiet rooms' });
  });

  it('patches only what changed, and never sends an empty body', () => {
    expect(buildReviewPatch(REVIEW, { rating: 5, comment: 'Lovely view' })).toEqual({ rating: 5 });
    expect(buildReviewPatch(REVIEW, { rating: 4, comment: 'Lovely view, slow lift' })).toEqual({
      comment: 'Lovely view, slow lift',
    });
    expect(buildReviewPatch(REVIEW, { rating: 4, comment: ' Lovely view ' })).toBeNull();
  });

  it('clears a removed comment with null', () => {
    expect(buildReviewPatch(REVIEW, { rating: 4, comment: '' })).toEqual({ comment: null });
  });

  it('allows a review only on a completed stay', () => {
    expect(canReview('completed')).toBe(true);
    expect(canReview('confirmed')).toBe(false);
    expect(canReview('cancelled')).toBe(false);
  });
});

describe('holdSecondsLeft (HTL-18)', () => {
  const now = Date.parse('2027-03-10T10:00:00.000Z');
  it('counts down whole seconds and stops at zero', () => {
    expect(holdSecondsLeft('2027-03-10T10:09:30.200Z', now)).toBe(571);
    expect(holdSecondsLeft('2027-03-10T09:59:00.000Z', now)).toBe(0);
    expect(holdSecondsLeft(undefined, now)).toBe(0);
  });
});

describe('dates and labels', () => {
  it('formats the hotel calendar date without shifting it by the browser zone', () => {
    expect(formatCalendarDate('2027-03-01')).toBe('Mar 1, 2027');
    expect(formatCalendarDate('not-a-date')).toBe('not-a-date');
  });

  it('lists room numbers', () => {
    expect(roomNumbers([{ roomNumber: '101' }])).toBe('Room 101');
    expect(roomNumbers([{ roomNumber: '101' }, { roomNumber: '204' }])).toBe('Rooms 101, 204');
  });
});

describe('moderator reservations (HTL-22)', () => {
  it('recognises only a hotel moderator with a hotel', () => {
    expect(isHotelModerator({ role: 'moderator', providerType: 'hotel', providerId: 'h1' })).toBe(true);
    expect(isHotelModerator({ role: 'moderator', providerType: 'airline', providerId: 'a1' })).toBe(false);
    expect(isHotelModerator({ role: 'hotel_moderator', providerType: 'hotel', providerId: 'h1' })).toBe(false);
    expect(isHotelModerator({ role: 'moderator', providerType: 'hotel', providerId: null })).toBe(false);
    expect(isHotelModerator(null)).toBe(false);
  });

  it('lets only the moderator of the review hotel reply, once (HTL-26)', () => {
    const own = { role: 'moderator', providerType: 'hotel', providerId: 'h1' };
    expect(canReplyToReview(own, { hotelId: 'h1' })).toBe(true);
    expect(canReplyToReview(own, { hotelId: 'h1', reply: { body: 'Thanks', at: '2099-01-01T00:00:00.000Z' } })).toBe(false);
    expect(canReplyToReview({ ...own, providerId: 'h2' }, { hotelId: 'h1' })).toBe(false);
    expect(canReplyToReview({ role: 'moderator', providerType: 'airline', providerId: 'h1' }, { hotelId: 'h1' })).toBe(false);
    expect(canReplyToReview({ role: 'user', providerType: null, providerId: null }, { hotelId: 'h1' })).toBe(false);
    expect(canReplyToReview(null, { hotelId: 'h1' })).toBe(false);
  });

  it('sends only the filters that are set', () => {
    expect(reservationsQuery({ status: null, from: null, to: null, page: 1 })).toBe('page=1');
    expect(reservationsQuery({ status: 'confirmed', from: '2027-03-01', to: '2027-03-31', page: 2 })).toBe(
      'page=2&status=confirmed&from=2027-03-01&to=2027-03-31',
    );
  });

  it('drops malformed dates, swaps a reversed range and fixes the page', () => {
    expect(normalizeReservationFilters({ status: null, from: '2027-3-1', to: '2027-03-31', page: 0 })).toEqual({
      status: null,
      from: null,
      to: '2027-03-31',
      page: 1,
    });
    expect(normalizeReservationFilters({ status: 'cancelled', from: '2027-04-01', to: '2027-03-01', page: 3 })).toEqual({
      status: 'cancelled',
      from: '2027-03-01',
      to: '2027-04-01',
      page: 3,
    });
  });
});

describe('REFUND_STATUS_LABELS (PAY-03)', () => {
  it('labels every refund status the backend emits', () => {
    expect(REFUND_STATUS_LABELS.pending).toBe('Refund processing');
    expect(REFUND_STATUS_LABELS.refunded).toBe('Refunded');
    expect(REFUND_STATUS_LABELS.failed).toMatch(/failed/i);
  });
});

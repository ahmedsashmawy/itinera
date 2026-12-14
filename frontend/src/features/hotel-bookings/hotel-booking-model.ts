/**
 * Response shapes and pure rules for the P6 reservation screens (HTL-17, HTL-20,
 * HTL-21, HTL-22, HTL-23, HTL-24, HTL-26). `openapi.json` leaves these bodies untyped,
 * so they mirror the backend views (`booking-view.ts`, `reservations.service.ts`,
 * `reviews.service.ts`) and P6.md section 4. Every row is keyed by `id`.
 */

/** Re-exported from the canonical money helper so hotel code has one source of truth. */
export { PLATFORM_CURRENCY } from '@/lib/format/money';

export const REVIEW_COMMENT_MAX = 1000;
/** HTL-26: `ReplyToReviewDto.body` is trimmed, then must be 1 to 500 characters. */
export const REVIEW_REPLY_MAX = 500;
export const RATING_MIN = 1;
export const RATING_MAX = 5;

export const BOOKING_STATUSES = ['pending_payment', 'confirmed', 'completed', 'expired', 'cancelled'] as const;
export type HotelBookingStatus = (typeof BOOKING_STATUSES)[number];

/** `GET /api/hotel-bookings` accepts only `page` and `group` (no `?status=`). */
export const BOOKING_GROUPS = ['upcoming', 'past', 'cancelled'] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];

/** Mirrors the backend `REFUND_STATUSES` (PAY-03): Pending, Refunded, Failed. */
export type RefundStatus = 'pending' | 'refunded' | 'failed';

export interface GuestCount {
  adults: number;
  children: number;
}

/** `GET /api/hotel-bookings/:id` and each list row (`HotelBookingView`). */
export interface HotelBookingView {
  id: string;
  /** Only once confirmed (HTL-17). */
  reference?: string;
  status: HotelBookingStatus;
  hotel: { id: string; name?: string; timeZone?: string };
  /** Hotel-local calendar dates, `YYYY-MM-DD`. */
  checkIn: string;
  checkOut: string;
  checkInTime?: string;
  checkOutTime?: string;
  nights: number;
  rooms: Array<{
    roomId: string;
    roomNumber: string;
    pricePerNightMinor: number;
    nights: number;
    guests: GuestCount;
    subtotalMinor: number;
  }>;
  guests: GuestCount;
  totalMinor: number;
  /** Only while `pending_payment`. */
  holdExpiresAt?: string;
  cancellation?: {
    feeMinor: number;
    refundPercent: number;
    refundMinor: number;
    refundId?: string;
    refundStatus?: RefundStatus;
    at: string;
  };
  completedAt?: string;
  createdAt: string;
}

/** HTL-21 refund quote: the `{ confirm: false }` answer and `cancellationPreview`. */
export interface CancellationQuote {
  allowed: boolean;
  daysRemaining: number;
  refundPercent: number;
  refundMinor: number;
  feeMinor: number;
}

export type HotelBookingDetail = HotelBookingView & { cancellationPreview?: CancellationQuote };
export type HotelBookingListItem = HotelBookingView & { group: BookingGroup };

/** `{ confirm: true }` answer. */
export interface CancelledHotelBooking {
  booking: HotelBookingView;
  refund: CancellationQuote;
}

/** HTL-22 row of `GET /api/hotels/:id/reservations`. */
export interface HotelReservationRow {
  id: string;
  reference?: string;
  status: HotelBookingStatus;
  /** `name` is "Deleted user" (and no email) for a deactivated guest. */
  guest: { userId: string; name: string; email?: string };
  checkIn: string;
  checkOut: string;
  rooms: Array<{ roomId: string; roomNumber: string; guests: GuestCount }>;
  totalMinor: number;
}

/** HTL-23/24 review (`ReviewView`). `author` is a plain string. */
export interface HotelReview {
  id: string;
  hotelId: string;
  bookingId: string;
  userId: string;
  author: string;
  rating: number;
  comment?: string;
  reply?: { body: string; at: string };
  createdAt: string;
}

export interface HotelReviewsPage {
  data: HotelReview[];
  meta: { page: number; limit: number; total: number; totalPages: number; ratingAvg: number; ratingCount: number };
}

export const GROUP_LABELS: Record<BookingGroup, string> = {
  upcoming: 'Upcoming',
  past: 'Past',
  cancelled: 'Cancelled',
};

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  pending: 'Refund processing',
  refunded: 'Refunded',
  failed: 'Refund failed, our team will follow up',
};

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function guestSummary({ adults, children }: GuestCount): string {
  const parts = [plural(adults, 'adult', 'adults')];
  if (children > 0) parts.push(plural(children, 'child', 'children'));
  return parts.join(', ');
}

/**
 * A hotel-local calendar date (`YYYY-MM-DD`) as "Mar 10, 2027". Formatted in
 * UTC on purpose: the string is already the hotel's date, so no zone may shift it.
 */
export function formatCalendarDate(isoDate: string, options: { weekday?: boolean } = {}): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    ...(options.weekday && { weekday: 'short' }),
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/** A calendar day picked in the browser as `YYYY-MM-DD` (local date, no zone shift). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** `YYYY-MM-DD` as a local `Date` for date pickers; `undefined` when malformed. */
export function parseIsoDate(isoDate: string | null | undefined): Date | undefined {
  const match = isoDate ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate) : null;
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function formatStay(checkIn: string, checkOut: string): string {
  return `${formatCalendarDate(checkIn)} – ${formatCalendarDate(checkOut)}`;
}

/** Whole seconds left on a hold; 0 once it has lapsed or when there is none. */
export function holdSecondsLeft(holdExpiresAt: string | undefined, now: number): number {
  if (!holdExpiresAt) return 0;
  const expires = new Date(holdExpiresAt).getTime();
  if (Number.isNaN(expires)) return 0;
  return Math.max(0, Math.ceil((expires - now) / 1000));
}

/** HTL-23: only a Completed reservation can be reviewed. */
export function canReview(status: HotelBookingStatus): boolean {
  return status === 'completed';
}

/** Room numbers of a reservation as "Rooms 101, 204". */
export function roomNumbers(rooms: ReadonlyArray<{ roomNumber: string }>): string {
  if (rooms.length === 0) return 'No rooms';
  return `${rooms.length === 1 ? 'Room' : 'Rooms'} ${rooms.map((room) => room.roomNumber).join(', ')}`;
}

export function totalGuests(rooms: ReadonlyArray<{ guests: GuestCount }>): GuestCount {
  return rooms.reduce(
    (sum, room) => ({ adults: sum.adults + room.guests.adults, children: sum.children + room.guests.children }),
    { adults: 0, children: 0 },
  );
}

export interface ReviewFormValues {
  rating: number;
  comment: string;
}

export type ReviewPatch = { rating?: number; comment?: string | null };

/**
 * HTL-23 `PATCH /api/reviews/:id` body: only the fields that changed. A
 * cleared comment is sent as `null` (the backend's way to remove it). Returns
 * `null` when nothing changed, because the backend rejects `{}`.
 */
export function buildReviewPatch(current: HotelReview, values: ReviewFormValues): ReviewPatch | null {
  const patch: ReviewPatch = {};
  if (values.rating !== current.rating) patch.rating = values.rating;
  const comment = values.comment.trim();
  const before = current.comment ?? '';
  if (comment !== before) patch.comment = comment === '' ? null : comment;
  return Object.keys(patch).length > 0 ? patch : null;
}

/** HTL-23 `POST /api/hotel-bookings/:id/review` body; an empty comment is left out. */
export function buildReviewCreate(values: ReviewFormValues): { rating: number; comment?: string } {
  const comment = values.comment.trim();
  return comment ? { rating: values.rating, comment } : { rating: values.rating };
}

export interface ReservationFilters {
  status: HotelBookingStatus | null;
  from: string | null;
  to: string | null;
  page: number;
}

/** HTL-22 query: `page`, optional `status`, and `from`/`to` as `YYYY-MM-DD`. */
export function reservationsQuery(filters: ReservationFilters): string {
  const params = new URLSearchParams({ page: String(Math.max(1, filters.page)) });
  if (filters.status) params.set('status', filters.status);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  return params.toString();
}

export function isHotelModerator(
  user: { role: string; providerType: string | null; providerId: string | null } | null | undefined,
): user is { role: 'moderator'; providerType: 'hotel'; providerId: string } {
  return Boolean(user && user.role === 'moderator' && user.providerType === 'hotel' && user.providerId);
}

/**
 * HTL-26 (bonus): only the moderator bound to the review's hotel can reply, and only once.
 * Moderators never see hidden reviews, so every review they can see can be answered.
 */
export function canReplyToReview(
  user: { role: string; providerType: string | null; providerId: string | null } | null | undefined,
  review: Pick<HotelReview, 'hotelId' | 'reply'>,
): boolean {
  return isHotelModerator(user) && user.providerId === review.hotelId && !review.reply;
}

/**
 * Typed failures raised by the hotel booking modules.
 *
 * `modules.md` 9: modules raise a code and details, and `ErrorFilter` (P1) is
 * the only place that turns one into a status and an envelope; it recognises
 * any error carrying a canonical `code` and a `details` array.
 */
import type { ErrorCode } from '../common/errors/error-codes';

/** The canonical codes this lane raises (`api-conventions.md` 6); a new one needs P5's sign-off. */
export type HotelFailureCode = Extract<
  ErrorCode,
  | 'VALIDATION_FAILED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'DUPLICATE'
  | 'ROOM_UNAVAILABLE'
  | 'NO_HOLD'
  | 'HOLD_EXPIRED'
  | 'PROVIDER_DEACTIVATED'
  | 'REVIEW_NOT_ELIGIBLE'
  | 'VERSION_CONFLICT'
  | 'EMAIL_NOT_VERIFIED'
>;

/** `details` shape fixed by `api-conventions.md` 6. */
export interface FailureDetail {
  field?: string;
  issue?: string;
  [key: string]: unknown;
}

export class HotelFailure extends Error {
  readonly code: HotelFailureCode;
  readonly details: FailureDetail[];

  constructor(code: HotelFailureCode, message: string, details: FailureDetail[] = []) {
    super(message);
    this.name = 'HotelFailure';
    this.code = code;
    this.details = details;
  }

  static validation(field: string, issue: string): HotelFailure {
    return new HotelFailure('VALIDATION_FAILED', `${field} ${issue}.`, [{ field, issue }]);
  }

  static notFound(what: string): HotelFailure {
    return new HotelFailure('NOT_FOUND', `${what} not found.`);
  }

  static roomUnavailable(roomIds: string[] = []): HotelFailure {
    return new HotelFailure(
      'ROOM_UNAVAILABLE',
      'One or more rooms are not available for every night of that stay.',
      roomIds.map((roomId) => ({ roomId })),
    );
  }

  static noHold(bookingId: string): HotelFailure {
    return new HotelFailure('NO_HOLD', 'That booking has no live hold.', [{ bookingId }]);
  }

  static forbidden(message = 'You do not have access to that resource.'): HotelFailure {
    return new HotelFailure('FORBIDDEN', message);
  }

  /** HTL-23: one review per reservation; the unique bookingId index is the guarantee. */
  static reviewExists(bookingId: string): HotelFailure {
    return new HotelFailure('DUPLICATE', 'That reservation already has a review.', [{ bookingId }]);
  }

  static reviewNotEligible(bookingId: string, currentStatus: string): HotelFailure {
    return new HotelFailure(
      'REVIEW_NOT_ELIGIBLE',
      'Only a completed reservation can be reviewed.',
      [{ bookingId, currentStatus }],
    );
  }

  /** `modules.md` 9: checked from the hotel's isActive before `reserve`. */
  static providerDeactivated(hotelId: string): HotelFailure {
    return new HotelFailure('PROVIDER_DEACTIVATED', 'That hotel is not taking bookings.', [{ hotelId }]);
  }

  /**
   * HTL-21 refusal: not Confirmed, or on/after the check-in date.
   * `api-conventions.md` 9 says a refused transition is a 409 with the current
   * status in details, but no canonical code names it. VERSION_CONFLICT is the
   * closest existing 409 until P5 decides; do not add a code here.
   */
  /** ACC-02: booking endpoints refuse an account whose email is not verified yet. */
  static emailNotVerified(): HotelFailure {
    return new HotelFailure('EMAIL_NOT_VERIFIED', 'Verify your email address before booking.');
  }

  static notCancellable(bookingId: string, currentStatus: string, issue: string): HotelFailure {
    return new HotelFailure('VERSION_CONFLICT', `That reservation cannot be cancelled: ${issue}.`, [
      { bookingId, currentStatus, issue },
    ]);
  }

  /** Raised by `confirm` when the hold's rows are no longer all there to flip. */
  static holdExpired(bookingId: string, currentStatus?: string): HotelFailure {
    return new HotelFailure('HOLD_EXPIRED', 'That hold has expired.', [
      { bookingId, ...(currentStatus !== undefined && { currentStatus }) },
    ]);
  }
}

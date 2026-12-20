/**
 * The canonical error codes from docs/api-conventions.md section 6.
 * One filter (ErrorFilter) turns these into the single error envelope; no
 * module chooses an HTTP status on its own.
 */
export const ERROR_STATUS = {
  AUTH_REQUIRED: 401,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_SUSPENDED: 403,
  ACCOUNT_LOCKED: 403,
  EMAIL_NOT_VERIFIED: 403,
  REVIEW_NOT_ELIGIBLE: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  DUPLICATE: 409,
  ACCOUNT_HAS_ACTIVE_BOOKINGS: 409,
  INVALID_CURRENCY: 400,
  INSUFFICIENT_SEATS: 409,
  CAPACITY_BELOW_BOOKED: 409,
  FLIGHT_NOT_BOOKABLE: 409,
  FLIGHT_DEPARTING: 409,
  NO_HOLD: 409,
  HOLD_EXPIRED: 409,
  ROOM_UNAVAILABLE: 409,
  PROVIDER_DEACTIVATED: 409,
  POLICY_NOT_ACCEPTED: 409,
  VERSION_CONFLICT: 409,
  UPLOAD_REJECTED: 400,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ERROR_STATUS, value);
}

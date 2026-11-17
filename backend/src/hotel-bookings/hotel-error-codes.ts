/**
 * The error codes the hotel booking lane may raise, with the status
 * `docs/api-conventions.md` 6 assigns each. P1's ErrorFilter is the only place
 * that turns a failure into a response (`modules.md` 9); the statuses are here
 * so Swagger `@ApiResponse` decorators quote the contract instead of retyping it.
 * Adding a code is a contract change that P5 approves.
 */
export const HOTEL_ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  FORBIDDEN: 403,
  REVIEW_NOT_ELIGIBLE: 403,
  NOT_FOUND: 404,
  DUPLICATE: 409,
  ROOM_UNAVAILABLE: 409,
  NO_HOLD: 409,
  HOLD_EXPIRED: 409,
  POLICY_NOT_ACCEPTED: 409,
  PROVIDER_DEACTIVATED: 409,
} as const;

export type HotelFailureCode = keyof typeof HOTEL_ERROR_STATUS;

export const HOTEL_ERROR_CODES = Object.keys(HOTEL_ERROR_STATUS) as HotelFailureCode[];

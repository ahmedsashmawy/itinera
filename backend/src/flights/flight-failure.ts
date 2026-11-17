/**
 * Typed failures raised by the flight modules.
 *
 * `modules.md` 9: modules raise a code and details, and `ErrorFilter` (P1) is
 * the only place that turns one into a status and an envelope. So this class
 * carries no status: the codes below are exactly the ones the flight lane may
 * raise, and every one of them appears in `docs/api-conventions.md` section 6.
 */

export type FlightFailureCode =
  | 'VALIDATION_FAILED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'DUPLICATE'
  | 'INSUFFICIENT_SEATS'
  | 'FLIGHT_NOT_BOOKABLE'
  | 'FLIGHT_DEPARTING'
  | 'CAPACITY_BELOW_BOOKED'
  | 'NO_HOLD'
  | 'HOLD_EXPIRED'
  | 'POLICY_NOT_ACCEPTED'
  | 'PROVIDER_DEACTIVATED'
  | 'INVALID_CURRENCY';

/** `details` shape fixed by `api-conventions.md` 6. */
export interface FailureDetail {
  field?: string;
  issue?: string;
  [key: string]: unknown;
}

export class FlightFailure extends Error {
  readonly code: FlightFailureCode;
  readonly details: FailureDetail[];

  constructor(code: FlightFailureCode, message: string, details: FailureDetail[] = []) {
    super(message);
    this.name = 'FlightFailure';
    this.code = code;
    this.details = details;
  }

  static validation(field: string, issue: string): FlightFailure {
    return new FlightFailure('VALIDATION_FAILED', `${field} ${issue}.`, [{ field, issue }]);
  }

  static notFound(what: string): FlightFailure {
    return new FlightFailure('NOT_FOUND', `${what} not found.`);
  }

  static notBookable(flightId: string): FlightFailure {
    return new FlightFailure(
      'FLIGHT_NOT_BOOKABLE',
      'That flight is not scheduled and cannot be booked.',
      [{ flightId }],
    );
  }

  static departing(flightId: string): FlightFailure {
    return new FlightFailure('FLIGHT_DEPARTING', 'That flight is departing and cannot be booked.', [
      { flightId },
    ]);
  }

  static insufficientSeats(flightId: string, cabinId: string, requested: number): FlightFailure {
    return new FlightFailure(
      'INSUFFICIENT_SEATS',
      'Not enough seats remain in that cabin.',
      [{ flightId, cabinId, requested }],
    );
  }

  static capacityBelowBooked(flightId: string, cabinId: string): FlightFailure {
    return new FlightFailure(
      'CAPACITY_BELOW_BOOKED',
      'That capacity is below the seats already booked or held.',
      [{ flightId, cabinId }],
    );
  }

  static noHold(bookingId: string): FlightFailure {
    return new FlightFailure('NO_HOLD', 'Complete the passengers against a live hold first.', [
      { bookingId },
    ]);
  }

  static holdExpired(bookingId: string): FlightFailure {
    return new FlightFailure('HOLD_EXPIRED', 'That hold has expired.', [{ bookingId }]);
  }
}

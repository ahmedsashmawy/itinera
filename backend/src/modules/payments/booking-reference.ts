import { AppError } from '../../common/errors/app-error';
import { BookingType } from '../../database/schemas/payment.schema';

export const REFERENCE_PREFIXES: Readonly<Record<BookingType, string>> = Object.freeze({
  flight: 'FL',
  hotel: 'HT',
});

/**
 * A booking reference is issued at confirmation (data-model 9/13, OQ-3) and is
 * unique. Deriving it from the ObjectId makes it unique without a second read
 * inside the transaction, where a unique-index collision could not be retried.
 */
export function bookingReference(type: BookingType, bookingId: string): string {
  const digits = bookingId.replace(/[^0-9a-f]/gi, '').toUpperCase();
  if (digits.length < 8) {
    throw new AppError('INTERNAL', 'A booking id of at least 8 hex digits is required for a reference.');
  }
  return `${REFERENCE_PREFIXES[type]}-${digits.slice(-8)}`;
}

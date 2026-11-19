import { AppError } from '../../common/errors/app-error';
import { BookingType } from '../../database/schemas/payment.schema';
import type { BookingsPort, BookingView } from './ports/bookings.port';

/**
 * Every P7 route reads a booking the same way: absent and someone else's are
 * the same NOT_FOUND (api-conventions 6), so a stranger cannot probe ids.
 */
export async function loadOwnedBooking(
  bookings: BookingsPort,
  userId: string,
  type: BookingType,
  bookingId: string,
): Promise<BookingView> {
  const booking = await bookings.find(type, bookingId);
  if (!booking || booking.userId !== userId) {
    throw new AppError('NOT_FOUND', 'No booking with that id.');
  }
  return booking;
}

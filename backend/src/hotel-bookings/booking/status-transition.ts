import type { ClientSession, Model, Types } from 'mongoose';

import { canTransition, type BookingStatus } from '../../common/enums/booking-status';
import type { HotelBookingModel } from '../schemas/hotel-booking.schema';

/**
 * The one conditional status update for hotel bookings
 * (`api-conventions.md` 9, `PLAN.md` 8.4): it matches only while the booking
 * is still in `from`, so of two racing paths (confirm vs sweep, cancel vs
 * cancel) exactly one moves it. Returns false when the state had already moved.
 *
 * TODO(P7): `modules.md` 6 puts this in the payments module's `transition()`.
 * Swap the body for that call when it lands; every caller already goes through here.
 */
export async function transitionBooking(
  bookings: Model<HotelBookingModel>,
  bookingId: Types.ObjectId,
  from: BookingStatus,
  to: BookingStatus,
  session: ClientSession | null,
  options: { set?: Record<string, unknown>; extraFilter?: Record<string, unknown> } = {},
): Promise<boolean> {
  // A pair outside GEN-11's table is a bug in the caller, not a state the user can reach.
  if (!canTransition(from, to)) {
    throw new Error(`No booking transition from ${from} to ${to}.`);
  }
  const result = await bookings.updateOne(
    { _id: bookingId, status: from, ...options.extraFilter },
    { $set: { status: to, ...options.set } },
    { session: session ?? undefined },
  );
  return result.modifiedCount === 1;
}

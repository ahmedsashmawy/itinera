import type { ClientSession, Model, Types } from 'mongoose';

import type { HotelBookingStatus } from '../hotel-booking.enums';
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
  from: HotelBookingStatus,
  to: HotelBookingStatus,
  session: ClientSession | null,
  options: { set?: Record<string, unknown>; extraFilter?: Record<string, unknown> } = {},
): Promise<boolean> {
  const result = await bookings.updateOne(
    { _id: bookingId, status: from, ...options.extraFilter },
    { $set: { status: to, ...options.set } },
    { session: session ?? undefined },
  );
  return result.modifiedCount === 1;
}

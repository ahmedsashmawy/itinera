import type { Types } from 'mongoose';

import type { CancellationTier } from './cancellation/refund';
import type { HotelClock } from './lifecycle';

/**
 * Every hotel field this lane reads or writes, in one place, because P5 owns
 * the `hotels` schema and has not merged it. Field names follow
 * `data-model.md` 10; when P5's schema lands, only this file changes.
 */

// ASSUMPTION(P5): P5 registers the hotels collection under this model name.
export const HOTEL_MODEL = 'Hotel';

// ASSUMPTION(P5): field names and types as in data-model.md 10.
export interface HotelRecord {
  _id: Types.ObjectId;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
  checkOutTime?: string;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  cancellationTiers?: CancellationTier[];
  photos?: string[];
}

/** HTL-11, PLAN 6: a deactivated hotel is hidden from search and cannot be booked. */
export function isHotelActive(hotel: HotelRecord): boolean {
  return hotel.isActive === true;
}

/** HTL-11: active hotels in a city or a country (reference-data keys). */
export function hotelSearchFilter(location: { cityId?: string; countryCode?: string }): Record<string, unknown> {
  return {
    isActive: true,
    ...(location.cityId !== undefined && { cityId: location.cityId }),
    ...(location.countryCode !== undefined && { countryCode: location.countryCode }),
  };
}

/**
 * The hotel's clock for a booking. The check-out time accepted at PAY-02
 * (`policySnapshot`, OQ-5) wins over the hotel's current one, so a later
 * policy edit does not move an existing stay's completion.
 */
export function hotelClock(hotel: HotelRecord, booking?: { policySnapshot?: { checkOutTime?: string } }): HotelClock {
  return { timeZone: hotel.timeZone, checkOutTime: booking?.policySnapshot?.checkOutTime ?? hotel.checkOutTime };
}

/** HTL-10, HTL-21: the tiers accepted at PAY-02, else the hotel's current ones. */
export function cancellationTiers(
  hotel: HotelRecord,
  booking: { policySnapshot?: { cancellationTiers?: CancellationTier[] } },
): CancellationTier[] {
  return booking.policySnapshot?.cancellationTiers ?? hotel.cancellationTiers ?? [];
}

/** HTL-23: the update that stores a recalculated rating on the hotel. */
export function hotelRatingUpdate(ratingAvg: number, ratingCount: number): Record<string, unknown> {
  return { $set: { ratingAvg, ratingCount } };
}

/** HTL-11 result card photo (GEN-08 stores the URLs). */
export function hotelPhoto(hotel: HotelRecord): string | undefined {
  return hotel.photos?.[0];
}

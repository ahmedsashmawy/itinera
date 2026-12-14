/**
 * Verified response shapes for the hotel endpoints (docs/plan-m2/P5.md §4).
 * `openapi.json` emits `content?: never` for these responses, so they mirror
 * `backend/src/modules/hotels/hotel-views.ts` exactly. Hotels and rooms use `id`.
 */

export interface CancellationTier {
  daysBefore: number;
  refundPercent: number;
}

export interface HotelView {
  id: string;
  name: string;
  address: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
  description?: string;
  photos: string[];
  starClass: number;
  amenities: string[];
  checkInTime?: string;
  checkOutTime?: string;
  isActive: boolean;
  ratingAvg: number;
  ratingCount: number;
  cancellationTiers: CancellationTier[];
  policyVersion: number;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface BlockedRange extends DateRange {
  reason?: string;
}

export interface RoomView {
  id: string;
  hotelId: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNightMinor: number;
  isActive: boolean;
  availability: DateRange[];
  blocked: BlockedRange[];
  everReserved: boolean;
}

/** `GET /api/hotels/:id` adds `stay` and `availableRooms` only when both dates were sent. */
export interface HotelDetailView extends HotelView {
  stay?: { checkIn: string; checkOut: string; nights: number };
  availableRooms?: RoomView[];
}

import { HotelBookingsTab as PartnerHotelBookingsTab } from '@/features/hotel-bookings/hotel-bookings-tab';

/**
 * HTL-20 / FLT-25: Fares' `<HotelBookingsTab />` is now on `develop`, so the
 * `/bookings` host mounts it directly. Keeping this one-line slot means the
 * outer Flights/Hotels tab host never changes when the partner lands.
 */
export function HotelBookingsTab() {
  return <PartnerHotelBookingsTab />;
}

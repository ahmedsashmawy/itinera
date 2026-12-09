import type { components } from '@/lib/api/schema';

export type BookingType = components['schemas']['CreatePaymentDto']['bookingType'];
export type PaymentStatus = 'pending' | 'succeeded' | 'failed';
export type RefundStatus = 'pending' | 'refunded' | 'failed';

export interface CheckoutPolicies {
  bookingType: BookingType;
  bookingId: string;
  policyVersion: number;
  cancellationTiers: Array<{ daysBefore: number; refundPercent: number }>;
  baggagePolicy?: { freeBags: number; maxBagKg: number; extraBagPriceMinor: number; maxExtraBags: number };
  checkInTime?: string;
  checkOutTime?: string;
  policyAccepted: boolean;
  policyAcceptedAt?: string;
}

interface BookingSummary {
  reference?: string;
  status: string;
  holdExpiresAt?: string;
  totalMinor: number;
  cancellation?: { refundId?: string; refundStatus?: RefundStatus; refundMinor?: number };
}

interface FlightCheckoutBooking extends BookingSummary {
  bookingId: string;
  segments: Array<{
    flightNumber?: string;
    airlineName?: string;
    cabinClass: string;
    priceMinor: number;
    departureAirportId?: string;
    arrivalAirportId?: string;
    departureUtc: string;
    arrivalUtc: string;
    departureTimeZone: string;
    arrivalTimeZone: string;
  }>;
  passengers: Array<{
    name: string;
    passengerType: string;
    extraBags: Array<{ weightKg: number }>;
    seatNo?: string;
    feeMinor: number;
  }>;
}

interface HotelCheckoutBooking extends BookingSummary {
  id: string;
  hotel: { name?: string; timeZone?: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  rooms: Array<{
    roomNumber: string;
    pricePerNightMinor: number;
    subtotalMinor: number;
    guests: { adults: number; children: number };
  }>;
}

export type CheckoutBooking = FlightCheckoutBooking | HotelCheckoutBooking;

// Booking details contain passenger passports, dates of birth and change-history records.
// Only the checkout projection may cross the Server Component boundary.
export function toCheckoutBooking(booking: CheckoutBooking): CheckoutBooking {
  const { reference, status, holdExpiresAt, totalMinor, cancellation } = booking;
  const common = {
    reference,
    status,
    holdExpiresAt,
    totalMinor,
    cancellation: cancellation && {
      refundId: cancellation.refundId,
      refundMinor: cancellation.refundMinor,
      refundStatus: cancellation.refundStatus,
    },
  };
  if ('segments' in booking) {
    return {
      ...common,
      bookingId: booking.bookingId,
      segments: booking.segments.map(
        ({
          flightNumber,
          airlineName,
          cabinClass,
          priceMinor,
          departureAirportId,
          arrivalAirportId,
          departureUtc,
          arrivalUtc,
          departureTimeZone,
          arrivalTimeZone,
        }) => ({
          flightNumber,
          airlineName,
          cabinClass,
          priceMinor,
          departureAirportId,
          arrivalAirportId,
          departureUtc,
          arrivalUtc,
          departureTimeZone,
          arrivalTimeZone,
        }),
      ),
      passengers: booking.passengers.map(({ name, passengerType, extraBags, seatNo, feeMinor }) => ({
        name,
        passengerType,
        extraBags: (extraBags ?? []).map(({ weightKg }) => ({ weightKg })),
        seatNo,
        feeMinor,
      })),
    };
  }
  return {
    ...common,
    id: booking.id,
    hotel: { name: booking.hotel.name, timeZone: booking.hotel.timeZone },
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    nights: booking.nights,
    rooms: booking.rooms.map(({ roomNumber, pricePerNightMinor, subtotalMinor, guests }) => ({
      roomNumber,
      pricePerNightMinor,
      subtotalMinor,
      guests: { adults: guests.adults, children: guests.children },
    })),
  };
}

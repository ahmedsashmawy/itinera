import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { BookingView } from '../ports/bookings.port';
import {
  BaggagePolicyView,
  CancellationTierView,
  ProviderPoliciesPort,
  ProviderPolicyView,
} from '../ports/provider-policies.port';

interface AirlineRow {
  _id: Types.ObjectId;
  baggagePolicy?: BaggagePolicyView;
  cancellationTiers?: CancellationTierView[];
  policyVersion?: number;
}

interface FlightRow {
  _id: Types.ObjectId;
  airlineId: Types.ObjectId;
}

interface HotelRow {
  _id: Types.ObjectId;
  cancellationTiers?: CancellationTierView[];
  checkInTime?: string;
  checkOutTime?: string;
  policyVersion?: number;
}

/**
 * Reads P3's `airlines`/`flights` and P5's `hotels` collections. A round trip can
 * mix carriers in theory; the first segment names the policy set the customer is
 * shown, which is the same flight the e-ticket is issued for.
 */
@Injectable()
export class LocalProviderPoliciesAdapter implements ProviderPoliciesPort {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async forBooking(booking: BookingView): Promise<ProviderPolicyView | null> {
    if (booking.type === 'hotel') return this.forHotel(booking.hotelId);
    return this.forFlight(booking.segments?.[0]?.flightId);
  }

  private async forFlight(flightId: string | undefined): Promise<ProviderPolicyView | null> {
    if (!flightId || !Types.ObjectId.isValid(flightId)) return null;

    const flight = await this.connection
      .collection<FlightRow>('flights')
      .findOne({ _id: new Types.ObjectId(flightId) }, { projection: { airlineId: 1 } });
    if (!flight) return null;

    const airline = await this.connection
      .collection<AirlineRow>('airlines')
      .findOne(
        { _id: flight.airlineId },
        { projection: { baggagePolicy: 1, cancellationTiers: 1, policyVersion: 1 } },
      );
    if (!airline) return null;

    return {
      policyVersion: airline.policyVersion ?? 1,
      cancellationTiers: airline.cancellationTiers ?? [],
      ...(airline.baggagePolicy ? { baggagePolicy: airline.baggagePolicy } : {}),
    };
  }

  private async forHotel(hotelId: string | undefined): Promise<ProviderPolicyView | null> {
    if (!hotelId || !Types.ObjectId.isValid(hotelId)) return null;

    const hotel = await this.connection.collection<HotelRow>('hotels').findOne(
      { _id: new Types.ObjectId(hotelId) },
      { projection: { cancellationTiers: 1, checkInTime: 1, checkOutTime: 1, policyVersion: 1 } },
    );
    if (!hotel) return null;

    return {
      policyVersion: hotel.policyVersion ?? 1,
      cancellationTiers: hotel.cancellationTiers ?? [],
      ...(hotel.checkInTime ? { checkInTime: hotel.checkInTime } : {}),
      ...(hotel.checkOutTime ? { checkOutTime: hotel.checkOutTime } : {}),
    };
  }
}

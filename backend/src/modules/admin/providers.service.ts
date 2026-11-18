import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ClientSession, Connection, Types } from 'mongoose';

import { AppError } from '../../common/errors/app-error';
import { ProviderType } from '../../database/schemas/user.schema';

export interface ProviderSummary {
  _id: Types.ObjectId;
  name: string;
  isActive: boolean;
}

export interface ProviderState {
  provider: ProviderSummary;
  /** False when the provider already held the requested state, so nothing was written. */
  changed: boolean;
}

interface HeldSeat {
  flightId: Types.ObjectId;
  cabinId: Types.ObjectId;
  count: number;
}

interface PendingFlightBooking {
  _id: Types.ObjectId;
  held?: boolean;
  heldSeats?: HeldSeat[];
}

/**
 * ACC-13 read half + ACC-15 write half over P3's airlines and P5's hotels.
 * Deactivation also releases open pending_payment holds (PLAN.md 6, P2.md 7): expired
 * holds return their seats/room-nights, while Confirmed bookings are never touched.
 */
@Injectable()
export class ProvidersService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async find(
    providerType: ProviderType,
    providerId: Types.ObjectId,
    session?: ClientSession,
  ): Promise<ProviderSummary> {
    const row = await this.collection(providerType).findOne<{
      _id: Types.ObjectId;
      name?: string;
      isActive?: boolean;
    }>({ _id: providerId }, { projection: { name: 1, isActive: 1 }, session });
    if (!row) {
      throw new AppError('NOT_FOUND', `${providerType === 'airline' ? 'Airline' : 'Hotel'} not found.`);
    }
    return {
      _id: row._id,
      name: String(row.name ?? ''),
      isActive: row.isActive !== false,
    };
  }

  /** Flip isActive idempotently; a concurrent change is a 409 VERSION_CONFLICT. */
  async setActive(
    providerType: ProviderType,
    providerId: Types.ObjectId,
    isActive: boolean,
    session?: ClientSession,
  ): Promise<ProviderState> {
    const current = await this.find(providerType, providerId, session);
    if (current.isActive === isActive) return { provider: current, changed: false };

    const stateFilter = current.isActive ? { isActive: { $ne: false } } : { isActive: false };
    const updated = await this.collection(providerType).findOneAndUpdate(
      { _id: providerId, ...stateFilter },
      { $set: { isActive } },
      { returnDocument: 'after', projection: { name: 1, isActive: 1 }, session },
    );
    if (!updated) {
      throw new AppError('VERSION_CONFLICT', 'The provider changed while you were acting on it.', [
        { currentStatus: current.isActive ? 'active' : 'inactive' },
      ]);
    }
    return {
      provider: {
        _id: updated._id as Types.ObjectId,
        name: String((updated as { name?: string }).name ?? ''),
        isActive: (updated as { isActive?: boolean }).isActive !== false,
      },
      changed: true,
    };
  }

  /** Release every open hold on the provider. Returns the number of expired bookings. */
  async releasePendingHolds(
    providerType: ProviderType,
    providerId: Types.ObjectId,
    session: ClientSession,
  ): Promise<number> {
    return providerType === 'airline'
      ? this.releaseFlightHolds(providerId, session)
      : this.releaseHotelHolds(providerId, session);
  }

  private async releaseFlightHolds(
    providerId: Types.ObjectId,
    session: ClientSession,
  ): Promise<number> {
    const flightIds = (
      await this.connection
        .collection('flights')
        .find({ airlineId: providerId }, { projection: { _id: 1 }, session })
        .toArray()
    ).map((row) => row._id as Types.ObjectId);
    if (flightIds.length === 0) return 0;

    const bookings = (await this.connection
      .collection('flight_bookings')
      .find(
        { status: 'pending_payment', 'segments.flightId': { $in: flightIds } },
        { projection: { held: 1, heldSeats: 1 }, session },
      )
      .toArray()) as unknown as PendingFlightBooking[];

    for (const booking of bookings) {
      if (booking.held === true) {
        for (const line of booking.heldSeats ?? []) {
          await this.connection.collection('flights').updateOne(
            { _id: line.flightId },
            {
              $inc: {
                'cabins.$[cabin].held': -line.count,
                'cabins.$[cabin].available': line.count,
              },
            },
            { arrayFilters: [{ 'cabin._id': line.cabinId }], session },
          );
        }
      }
      await this.connection
        .collection('flight_bookings')
        .updateOne(
          { _id: booking._id, status: 'pending_payment' },
          { $set: { status: 'expired', held: false } },
          { session },
        );
    }
    return bookings.length;
  }

  private async releaseHotelHolds(
    providerId: Types.ObjectId,
    session: ClientSession,
  ): Promise<number> {
    const bookings = await this.connection
      .collection('hotel_bookings')
      .find({ status: 'pending_payment', hotelId: providerId }, { projection: { _id: 1 }, session })
      .toArray();

    for (const booking of bookings) {
      await this.connection
        .collection('room_nights')
        .deleteMany({ bookingId: booking._id, state: 'held' }, { session });
      await this.connection
        .collection('hotel_bookings')
        .updateOne(
          { _id: booking._id, status: 'pending_payment' },
          { $set: { status: 'expired' } },
          { session },
        );
    }
    return bookings.length;
  }

  private collection(providerType: ProviderType) {
    return this.connection.collection(providerType === 'airline' ? 'airlines' : 'hotels');
  }
}

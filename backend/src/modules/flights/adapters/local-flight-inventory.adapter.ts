import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ClientSession, Connection, Types } from 'mongoose';
import { AppError } from '../../../common/errors/app-error';
import { FlightInventoryPort } from '../ports/flight-inventory.port';

interface CabinRow {
  _id: Types.ObjectId;
  capacity: number;
  available: number;
  held: number;
}

interface FlightRow {
  _id: Types.ObjectId;
  cabins: CabinRow[];
}

interface HeldLine {
  flightId: Types.ObjectId;
  cabinId: Types.ObjectId;
  count: number;
}

interface BookingRow {
  _id: Types.ObjectId;
  held?: boolean;
  heldSeats?: HeldLine[];
}

/**
 * Stand-in for P4's FlightInventoryService. It keeps the same contract:
 * available + held <= capacity, neither negative, and `booked` derived as
 * capacity - available - held rather than stored.
 */
@Injectable()
export class LocalFlightInventoryAdapter implements FlightInventoryPort {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async changeCapacity(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    newCapacity: number,
    session: ClientSession,
  ): Promise<void> {
    const flights = this.connection.collection<FlightRow>('flights');
    const flight = await flights.findOne({ _id: flightId }, { session });
    if (!flight) throw new AppError('NOT_FOUND', 'Flight not found.');

    const cabin = flight.cabins.find((row) => row._id.equals(cabinId));
    if (!cabin) throw new AppError('NOT_FOUND', 'Cabin not found.');

    const booked = cabin.capacity - cabin.available - cabin.held;
    const available = newCapacity - booked - cabin.held;
    if (available < 0) {
      throw new AppError('CAPACITY_BELOW_BOOKED', 'Capacity cannot fall below booked and held seats.', [
        { field: 'capacity', issue: 'below seats already booked or held' },
      ]);
    }

    // Match the old capacity so a concurrent edit aborts instead of overwriting.
    const result = await flights.updateOne(
      { _id: flightId, cabins: { $elemMatch: { _id: cabinId, capacity: cabin.capacity } } },
      { $set: { 'cabins.$.capacity': newCapacity, 'cabins.$.available': available } },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw new AppError('VERSION_CONFLICT', 'The cabin changed while its capacity was being updated.');
    }
  }

  /**
   * A hold returns held seats; a Confirmed booking returns sold seats. Seats are
   * assignments only, so they are removed with the release (modules.md 3).
   */
  async release(bookingId: Types.ObjectId, session: ClientSession): Promise<void> {
    const bookings = this.connection.collection<BookingRow>('flight_bookings');
    const booking = await bookings.findOne({ _id: bookingId }, { session });
    if (!booking) throw new AppError('NOT_FOUND', 'Booking not found.');

    const flights = this.connection.collection<FlightRow>('flights');
    for (const line of booking.heldSeats ?? []) {
      await flights.updateOne(
        { _id: line.flightId },
        {
          $inc: {
            'cabins.$[cabin].available': line.count,
            'cabins.$[cabin].held': booking.held ? -line.count : 0,
          },
        },
        { session, arrayFilters: [{ 'cabin._id': line.cabinId }] },
      );
    }

    if (booking.held) {
      await bookings.updateOne({ _id: bookingId, held: true }, { $set: { held: false } }, { session });
    }

    await this.connection.collection('seats').deleteMany({ bookingId }, { session });
  }
}

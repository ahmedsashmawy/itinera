import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthContext } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { isDuplicateKeyError } from '../../common/errors/mongo-errors';
import { TransactionRunner } from '../../common/transactions/transaction-runner.service';
import { parseObjectId } from '../../common/validation/object-id';
import {
  Flight,
  FlightDocument,
  Seat,
  SeatDocument,
} from '../../database/schemas/flight-catalog.schema';
import { AssignSeatDto } from './dto/seat.dto';
import { FLIGHT_BOOKINGS, FlightBookingsPort } from './ports/flight-bookings.port';
import { generateSeatNumbers, isSeatWithinCapacity } from './seat-map';

/**
 * FLT-28 (bonus). `seats` holds assignments only; the rest of the map is
 * generated from each cabin's capacity. Kept separate so the bonus lands as its
 * own final commit.
 */
@Injectable()
export class FlightSeatService {
  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel(Seat.name) private readonly seats: Model<SeatDocument>,
    @Inject(FLIGHT_BOOKINGS) private readonly bookings: FlightBookingsPort,
    private readonly transactions: TransactionRunner,
  ) {}

  async seatMap(flightId: string) {
    const flight = await this.requireFlight(flightId);
    const assigned = await this.seats.find({ flightId: new Types.ObjectId(flightId) }).lean().exec();

    return {
      cabins: flight.cabins.map((cabin) => {
        const taken = new Set(
          assigned
            .filter((seat) => String(seat.cabinId) === String(cabin._id))
            .map((seat) => seat.seatNo),
        );

        return {
          cabinId: String(cabin._id),
          cabinClass: cabin.cabinClass,
          capacity: cabin.capacity,
          seats: generateSeatNumbers(cabin.capacity).map((seatNo) => ({
            seatNo,
            assigned: taken.has(seatNo),
          })),
        };
      }),
    };
  }

  /** The booking owner, or an admin, sets one passenger's seat. */
  async assignSeat(bookingId: string, dto: AssignSeatDto, auth: AuthContext) {
    const bookingObjectId = parseObjectId(bookingId, 'bookingId');
    const booking = await this.bookings.findById(bookingObjectId);
    if (!booking) throw new AppError('NOT_FOUND', 'Booking not found.');

    if (booking.userId !== auth.userId && auth.role !== 'admin') {
      throw new AppError('FORBIDDEN', 'You may only choose seats on your own booking.');
    }
    if (booking.status !== 'confirmed') {
      throw new AppError('VALIDATION_FAILED', 'Seats can only be chosen on a confirmed booking.', [
        { field: 'status', issue: `booking is ${booking.status}` },
      ]);
    }
    const passenger = booking.passengers[dto.passengerIndex];
    if (!passenger) {
      throw new AppError('VALIDATION_FAILED', 'Passenger index is out of range.', [
        { field: 'passengerIndex', issue: 'no such passenger' },
      ]);
    }
    // FLT-19 / PLAN.md 8.2: an infant pays 10% and occupies no seat.
    if (passenger.passengerType === 'infant') {
      throw new AppError('VALIDATION_FAILED', 'Infants travel without a seat.', [
        { field: 'passengerIndex', issue: 'an infant passenger holds no seat' },
      ]);
    }

    // A round trip has two segments, so the cabin names the leg this seat is on.
    // Using segments[0] would put every seat on the outbound flight.
    const segment = booking.segments.find((row) => row.cabinId === dto.cabinId);
    if (!segment) {
      throw new AppError('NOT_FOUND', 'That cabin is not part of this booking.', [
        { field: 'cabinId', issue: 'no segment of this booking uses that cabin' },
      ]);
    }

    const flightObjectId = parseObjectId(segment.flightId, 'flightId');
    const cabinObjectId = parseObjectId(segment.cabinId, 'cabinId');
    const seatNo = dto.seatNo.toUpperCase();

    await this.transactions.run(async (session) => {
      const flight = await this.flights.findOne({ _id: flightObjectId }).session(session).exec();
      if (!flight) throw new AppError('NOT_FOUND', 'Flight not found.');
      if (flight.status !== 'scheduled' || flight.departureUtc.getTime() <= Date.now()) {
        throw new AppError('FLIGHT_NOT_BOOKABLE', 'Seats cannot be assigned after a flight closes or cancels.', [
          { field: 'flightId', issue: 'flight is no longer open for seat assignment' },
        ]);
      }

      const cabin = flight.cabins.find((row) => row._id.equals(cabinObjectId));
      if (!cabin) throw new AppError('NOT_FOUND', 'Cabin not found.');

      if (!isSeatWithinCapacity(seatNo, cabin.capacity)) {
        throw new AppError('VALIDATION_FAILED', 'That seat is outside the cabin capacity.', [
          { field: 'seatNo', issue: 'outside the generated seat map' },
        ]);
      }

      const current = await this.seats
        .findOne(
          {
            bookingId: bookingObjectId,
            flightId: flightObjectId,
            cabinId: cabinObjectId,
            passengerIndex: dto.passengerIndex,
          },
          null,
          { session },
        )
        .exec();
      const unchanged = current !== null && current.seatNo === seatNo;

      if (!unchanged) {
        // Delete any existing seat for this leg inside the transaction before inserting
        // the new one so the unique per-leg index stays satisfied and any collision rolls back.
        if (current) {
          await this.seats.deleteOne({ _id: current._id }, { session }).exec();
        }
        try {
          await this.seats.create(
            [
              {
                flightId: flightObjectId,
                cabinId: cabinObjectId,
                seatNo,
                bookingId: bookingObjectId,
                passengerIndex: dto.passengerIndex,
              },
            ],
            { session },
          );
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            throw new AppError('DUPLICATE', 'That seat is already taken.', [
              { field: 'seatNo', issue: 'already assigned' },
            ]);
          }
          throw error;
        }
      }

      await this.bookings.setPassengerSeat(
        bookingObjectId,
        dto.passengerIndex,
        seatNo,
        session,
        segment.cabinId,
      );
    });

    const updated = await this.bookings.findById(bookingObjectId);
    return {
      id: updated?.id,
      reference: updated?.reference,
      status: updated?.status,
      passengers: updated?.passengers ?? [],
    };
  }

  private async requireFlight(id: string): Promise<FlightDocument> {
    const flight = await this.flights.findById(parseObjectId(id, 'flightId')).exec();
    if (!flight) throw new AppError('NOT_FOUND', 'Flight not found.');
    return flight;
  }
}

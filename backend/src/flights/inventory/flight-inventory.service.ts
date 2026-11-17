import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';

import { DEPARTURE_LAG_MS } from '../booking.enums';
import { FlightFailure } from '../flight-failure';

/**
 * Flight inventory — `docs/design/modules.md` 3, owner P4. The seat arithmetic
 * lives here and nowhere else: P3's capacity edit calls `changeCapacity`, and
 * P7's transitions call `confirm` and `release` from inside their transaction.
 *
 * Rules this file is responsible for (`PLAN.md` 8.0, 8.1, 8.1b):
 *
 * - Every method takes the caller's session as a **required** argument, so no
 *   write can quietly run outside the transaction.
 * - The guard is in the query. `arrayFilters` only selects cabin elements and
 *   would return the document unchanged on a failed condition, which reads as
 *   success; `cabins: { $elemMatch: ... }` is what actually refuses the write.
 * - The booking is inserted by the caller first and the counters move second,
 *   both in one transaction. `heldSeats` is written by `reserve` here and is the
 *   only record `release` reads — nobody recomputes what was taken.
 * - `booked` is never stored. The invariant is `available + held <= capacity`
 *   with neither value negative, and `booked := capacity - available - held`.
 * - Failures are typed. The disambiguating read happens only after a null
 *   result, inside the same session.
 */

export const FLIGHT_MODEL = 'Flight';
export const FLIGHT_BOOKING_MODEL = 'FlightBooking';

/**
 * The part of `flights` this module touches. P3 owns the collection; importing
 * its schema here would couple the two lanes, and every field read below is
 * fixed by `data-model.md` 7.
 */
export interface FlightCabinCounters {
  _id: Types.ObjectId;
  cabinClass: string;
  capacity: number;
  available: number;
  held: number;
}

export interface FlightCounterDocument {
  _id: Types.ObjectId;
  status: 'scheduled' | 'departed' | 'cancelled';
  departureUtc: Date;
  cabins: FlightCabinCounters[];
}

export interface HeldSeatLine {
  flightId: Types.ObjectId | string;
  cabinId: Types.ObjectId | string;
  count: number;
}

/** The part of `flight_bookings` this module touches. */
interface BookingHoldState {
  _id: Types.ObjectId;
  status: string;
  held: boolean;
  heldSeats: Array<{ flightId: Types.ObjectId; cabinId: Types.ObjectId; count: number }>;
}

function toObjectId(value: Types.ObjectId | string, field: string): Types.ObjectId {
  if (value instanceof Types.ObjectId) {
    return value;
  }
  if (!Types.ObjectId.isValid(value)) {
    throw FlightFailure.validation(field, 'must be a 24-character hex id');
  }
  return new Types.ObjectId(value);
}

@Injectable()
export class FlightInventoryService {
  constructor(
    @InjectModel(FLIGHT_MODEL) private readonly flights: Model<FlightCounterDocument>,
    @InjectModel(FLIGHT_BOOKING_MODEL) private readonly bookings: Model<BookingHoldState>,
  ) {}

  /**
   * Takes every seat line, or none. The caller has already inserted the
   * Pending Payment booking in the same transaction; this call records what it
   * took on that booking and then moves each cabin's counters.
   *
   * A round trip's second line failing throws, so the transaction aborts and the
   * first line's seats and the booking insert roll back with it (FLT-12).
   */
  async reserve(
    bookingId: Types.ObjectId,
    lines: readonly HeldSeatLine[],
    session: ClientSession,
  ): Promise<void> {
    if (lines.length === 0) {
      throw FlightFailure.validation('segments', 'must contain at least one segment');
    }

    const heldSeats = lines.map((line) => ({
      flightId: toObjectId(line.flightId, 'flightId'),
      cabinId: toObjectId(line.cabinId, 'cabinId'),
      count: line.count,
    }));

    const written = await this.bookings.updateOne(
      { _id: bookingId, status: 'pending_payment', held: true },
      { $set: { heldSeats } },
      { session },
    );
    if (written.matchedCount !== 1) {
      throw FlightFailure.noHold(String(bookingId));
    }

    for (const line of heldSeats) {
      await this.takeHold(line.flightId, line.cabinId, line.count, session);
    }
  }

  /**
   * Converted seats become booked seats: `held` drops by the line count and
   * nothing touches `available`, so `available = capacity - booked - held`
   * still holds (FLT-23). A zero or partial match aborts the transaction; a
   * silent zero would commit and drive `held` negative on the next attempt.
   */
  async confirm(bookingId: Types.ObjectId, session: ClientSession): Promise<void> {
    const booking = (await this.bookings
      .findOne({ _id: bookingId, status: 'pending_payment' })
      .select({ held: 1, heldSeats: 1 })
      .session(session)
      .lean()) as BookingHoldState | null;

    if (!booking) {
      throw FlightFailure.noHold(String(bookingId));
    }
    if (!booking.held) {
      throw FlightFailure.holdExpired(String(bookingId));
    }

    for (const seat of booking.heldSeats) {
      const updated = await this.flights.updateOne(
        {
          _id: seat.flightId,
          cabins: { $elemMatch: { _id: seat.cabinId, held: { $gte: seat.count } } },
        },
        { $inc: { 'cabins.$.held': -seat.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw FlightFailure.holdExpired(String(bookingId));
      }
    }

    await this.bookings.updateOne(
      { _id: bookingId, status: 'pending_payment' },
      { $set: { held: false } },
      { session },
    );
  }

  /**
   * Follows the booking's state, so one function covers both directions
   * (`modules.md` 3): a held booking returns held seats (`available += n`,
   * `held -= n`); a Confirmed booking being cancelled returns sold seats
   * (`available += n`). Both clear `held`, which makes the sweep's second pass
   * a no-op.
   */
  async release(bookingId: Types.ObjectId, session: ClientSession): Promise<void> {
    const booking = (await this.bookings
      .findOne({ _id: bookingId })
      .select({ status: 1, held: 1, heldSeats: 1 })
      .session(session)
      .lean()) as BookingHoldState | null;

    if (!booking) {
      throw FlightFailure.notFound('Booking');
    }

    const returningHeldSeats = booking.held === true && booking.status === 'pending_payment';

    for (const seat of booking.heldSeats ?? []) {
      const inc = returningHeldSeats
        ? { 'cabins.$.available': seat.count, 'cabins.$.held': -seat.count }
        : { 'cabins.$.available': seat.count };

      await this.flights.updateOne(
        { _id: seat.flightId, cabins: { $elemMatch: { _id: seat.cabinId } } },
        { $inc: inc },
        { session },
      );
    }

    await this.bookings.updateOne({ _id: bookingId }, { $set: { held: false } }, { session });
  }

  /**
   * FLT-05 capacity edit, called by P3. The one read-then-write in the module, so
   * it is optimistic inside the transaction: the update matches the capacity that
   * was read, and a concurrent edit aborts. A reduction that would drive
   * `available` below zero is `CAPACITY_BELOW_BOOKED`, never a negative count.
   */
  async changeCapacity(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    newCapacity: number,
    session: ClientSession,
  ): Promise<void> {
    const flight = (await this.flights
      .findOne({ _id: flightId })
      .select({ cabins: 1 })
      .session(session)
      .lean()) as FlightCounterDocument | null;

    const cabin = flight?.cabins.find((candidate) => candidate._id.equals(cabinId));
    if (!cabin) {
      throw FlightFailure.notFound('Cabin');
    }

    const delta = newCapacity - cabin.capacity;
    if (delta === 0) {
      return;
    }
    if (cabin.available + delta < 0) {
      throw FlightFailure.capacityBelowBooked(String(flightId), String(cabinId));
    }

    const updated = await this.flights.updateOne(
      { _id: flightId, cabins: { $elemMatch: { _id: cabinId, capacity: cabin.capacity } } },
      {
        $inc: {
          'cabins.$.capacity': delta,
          'cabins.$.available': delta,
        },
      },
      { session },
    );
    if (updated.modifiedCount !== 1) {
      throw new FlightFailure(
        'CAPACITY_BELOW_BOOKED',
        'That capacity changed while the edit was being applied; retry.',
        [{ flightId: String(flightId), cabinId: String(cabinId) }],
      );
    }
  }

  /** `PLAN.md` 8.1: the guarded increment, or a typed failure from one follow-up read. */
  private async takeHold(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    count: number,
    session: ClientSession,
  ): Promise<void> {
    const now = new Date();
    const taken = await this.flights.findOneAndUpdate(
      {
        _id: flightId,
        status: 'scheduled',
        departureUtc: { $gt: now },
        cabins: { $elemMatch: { _id: cabinId, available: { $gte: count } } },
      },
      { $inc: { 'cabins.$.available': -count, 'cabins.$.held': count } },
      { new: true, session },
    );

    if (taken) {
      return;
    }

    const flight = (await this.flights
      .findOne({ _id: flightId })
      .select({ status: 1, departureUtc: 1, cabins: 1 })
      .session(session)
      .lean()) as FlightCounterDocument | null;

    if (!flight || flight.status !== 'scheduled') {
      throw FlightFailure.notBookable(String(flightId));
    }
    if (flight.departureUtc.getTime() <= now.getTime() + DEPARTURE_LAG_MS) {
      throw FlightFailure.departing(String(flightId));
    }
    throw FlightFailure.insufficientSeats(String(flightId), String(cabinId), count);
  }
}

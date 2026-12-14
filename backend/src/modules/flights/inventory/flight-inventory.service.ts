import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Collection, Connection, Model, Types } from 'mongoose';

import { AppError } from '../../../common/errors/app-error';
import type { ChangeHistoryEntry, FlightBookingSegment } from '../booking.types';
import { DEPARTURE_GUARD_MS } from '../flight-validation';
import { extraBagFeeMinor, type BaggageTerms } from '../pricing/flight-pricing';
import { FLIGHT_BOOKING_MODEL, FlightBookingModel } from '../schemas/flight-booking.schema';
import { isSeatWithinCapacity } from '../seat-map';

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
 * - Failures are typed: AppError with a code from `api-conventions.md` 6, and
 *   the disambiguating read happens only after a null result, in the session.
 */

/** The part of `flights` this module touches. P3 owns the collection and its schema. */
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

export interface ChangeTargetLine {
  segmentIndex: number;
  targetFlightId: Types.ObjectId;
  targetCabinId: Types.ObjectId;
  count: number;
}

/** The part of `flight_bookings` this module touches. */
interface BookingHoldState {
  _id: Types.ObjectId;
  status: string;
  held: boolean;
  holdExpiresAt?: Date;
  heldSeats: Array<{ flightId: Types.ObjectId; cabinId: Types.ObjectId; count: number }>;
}

function toObjectId(value: Types.ObjectId | string, field: string): Types.ObjectId {
  if (value instanceof Types.ObjectId) {
    return value;
  }
  if (!Types.ObjectId.isValid(value)) {
    throw new AppError('VALIDATION_FAILED', `${field} must be a booking id.`, [
      { field, issue: 'must be a 24-character hex id' },
    ]);
  }
  return new Types.ObjectId(value);
}

@Injectable()
export class FlightInventoryService {
  private readonly flights: Collection<FlightCounterDocument>;
  private readonly seats: Collection<{
    bookingId: Types.ObjectId;
    flightId?: Types.ObjectId;
    cabinId?: Types.ObjectId;
    passengerIndex?: number;
    seatNo?: string;
  }>;

  constructor(
    @InjectConnection() connection: Connection,
    @InjectModel(FLIGHT_BOOKING_MODEL) private readonly bookings: Model<FlightBookingModel>,
  ) {
    // P3 owns the flights schema in its own lane. Reading the collection through
    // the connection keeps one owner of the type and avoids a second model
    // registration that would collide the moment their module lands.
    this.flights = connection.collection<FlightCounterDocument>('flights');
    this.seats = connection.collection('seats');
  }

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
      throw new AppError('VALIDATION_FAILED', 'A hold needs at least one segment.', [
        { field: 'segments', issue: 'must contain at least one segment' },
      ]);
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
      throw new AppError('NO_HOLD', 'Complete the passengers against a live hold first.', [
        { bookingId: String(bookingId) },
      ]);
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
      .findOne({ _id: bookingId })
      .select({ held: 1, holdExpiresAt: 1, heldSeats: 1 })
      .session(session)
      .lean()) as BookingHoldState | null;

    if (!booking) {
      throw new AppError('NO_HOLD', 'That booking has no live hold.', [
        { bookingId: String(bookingId) },
      ]);
    }
    if (!booking.held || (booking.holdExpiresAt && booking.holdExpiresAt.getTime() <= Date.now())) {
      throw new AppError('HOLD_EXPIRED', 'That hold has expired.', [
        { bookingId: String(bookingId) },
      ]);
    }

    // Pre-verify every held segment cabin before decrementing any counter so a
    // caller catching HOLD_EXPIRED in this session never observes partial moves.
    for (const seat of booking.heldSeats) {
      const matched = await this.flights.findOne(
        {
          _id: seat.flightId,
          cabins: { $elemMatch: { _id: seat.cabinId, held: { $gte: seat.count } } },
        },
        { projection: { _id: 1 }, session },
      );
      if (!matched) {
        throw new AppError('HOLD_EXPIRED', 'That hold no longer matches the seat counters.', [
          { bookingId: String(bookingId), flightId: String(seat.flightId) },
        ]);
      }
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
        throw new AppError('HOLD_EXPIRED', 'That hold no longer matches the seat counters.', [
          { bookingId: String(bookingId), flightId: String(seat.flightId) },
        ]);
      }
    }

    const cleared = await this.bookings.updateOne(
      { _id: bookingId, held: true },
      { $set: { held: false } },
      { session },
    );
    if (cleared.modifiedCount !== 1) {
      throw new AppError('HOLD_EXPIRED', 'That hold was already confirmed.', [
        { bookingId: String(bookingId) },
      ]);
    }
  }

  /**
   * Follows the booking's state, so one function covers both directions
   * (`modules.md` 3): a held booking returns held seats (`available += n`,
   * `held -= n`); a Confirmed booking being cancelled returns sold seats
   * (`available += n`). Both clear `held`, which makes the sweep's second pass a
   * no-op.
   *
   * Idempotent by claim: the release is won by clearing `heldSeats` in the same
   * write that clears `held`, and the counters move only for the caller that won.
   * A second call finds no lines left and returns, so `available` can never be
   * incremented twice above `capacity` (the cancel handler and the sweep both
   * call this).
   */
  async release(bookingId: Types.ObjectId, session: ClientSession): Promise<void> {
    const booking = (await this.bookings
      .findOne({ _id: bookingId })
      .select({ status: 1, held: 1, heldSeats: 1 })
      .session(session)
      .lean()) as BookingHoldState | null;

    if (!booking) {
      throw new AppError('NOT_FOUND', 'Booking not found.', [{ bookingId: String(bookingId) }]);
    }

    // `held` is the discriminator, not the status: confirm clears it, so a
    // Confirmed booking being cancelled returns sold seats and an expiring hold
    // returns held seats. A status test would miss the expiry path and drive
    // `available + held` above capacity.
    const returningHeldSeats = booking.held === true;
    const seats = booking.heldSeats ?? [];

    if (seats.length === 0) {
      return;
    }

    const claimed = await this.bookings.updateOne(
      { _id: bookingId, held: booking.held, 'heldSeats.0': { $exists: true } },
      { $set: { held: false, heldSeats: [] } },
      { session },
    );
    if (claimed.modifiedCount !== 1) {
      return;
    }

    for (const seat of seats) {
      const updated = await this.flights.updateOne(
        {
          _id: seat.flightId,
          cabins: {
            $elemMatch: returningHeldSeats
              ? { _id: seat.cabinId, held: { $gte: seat.count } }
              : { _id: seat.cabinId },
          },
        },
        {
          $inc: returningHeldSeats
            ? { 'cabins.$.available': seat.count, 'cabins.$.held': -seat.count }
            : { 'cabins.$.available': seat.count },
        },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw new AppError('INTERNAL', 'The seat counters no longer match the booking.', [
          { bookingId: String(bookingId), flightId: String(seat.flightId) },
        ]);
      }
    }

    await this.seats.deleteMany({ bookingId }, { session });
  }

  /**
   * FLT-27 step 1: take holds (`available -n, held +n`) for every changed segment
   * inside the caller's transaction so a full cabin aborts the whole change.
   */
  async takeChangeHolds(targets: readonly ChangeTargetLine[], session: ClientSession): Promise<void> {
    for (const target of targets) {
      await this.takeHold(target.targetFlightId, target.targetCabinId, target.count, session);
    }
  }

  /**
   * FLT-27 immediate settlement (deltaMinor <= 0): target held becomes booked
   * (`held -n`), old booked seats return to `available (+n)`, and seat
   * assignments on changed flights are cleared. Returns any remaining seat
   * assignments keyed by `passengerIndex`.
   */
  async settleImmediateChange(
    bookingId: Types.ObjectId,
    oldLines: readonly HeldSeatLine[],
    targets: readonly ChangeTargetLine[],
    session: ClientSession,
  ): Promise<Map<number, Record<string, string>>> {
    for (const target of targets) {
      const updated = await this.flights.updateOne(
        {
          _id: target.targetFlightId,
          cabins: { $elemMatch: { _id: target.targetCabinId, held: { $gte: target.count } } },
        },
        { $inc: { 'cabins.$.held': -target.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw new AppError('HOLD_EXPIRED', 'The target flight change hold expired before settlement.', [
          { bookingId: String(bookingId), flightId: String(target.targetFlightId) },
        ]);
      }
    }

    const oldFlightIds: Types.ObjectId[] = [];
    for (const old of oldLines) {
      const flightId = toObjectId(old.flightId, 'flightId');
      const cabinId = toObjectId(old.cabinId, 'cabinId');
      oldFlightIds.push(flightId);
      const updated = await this.flights.updateOne(
        {
          _id: flightId,
          cabins: { $elemMatch: { _id: cabinId } },
        },
        { $inc: { 'cabins.$.available': old.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw new AppError('INTERNAL', 'The original flight counters no longer match the booking.', [
          { bookingId: String(bookingId), flightId: String(flightId) },
        ]);
      }
    }

    return this.clearChangedSeats(bookingId, oldFlightIds, session);
  }

  /**
   * FLT-27 step 3 (webhook settlement for deltaMinor > 0): inside P7's transaction,
   * confirm target holds, release changed old seats, swap segments/passengers/totals,
   * record history and clear `changePending`. Returns `{ applied: false }` when the
   * pending change already expired or moved so the webhook triggers auto-refund.
   */
  async settlePendingChange(
    bookingId: Types.ObjectId,
    paymentId: Types.ObjectId,
    session: ClientSession,
  ): Promise<{ applied: boolean; userId?: string; reference?: string }> {
    const booking = await this.bookings
      .findOne({ _id: bookingId, status: 'confirmed', 'changePending.paymentId': paymentId })
      .session(session)
      .lean<FlightBookingModel & { _id: Types.ObjectId }>()
      .exec();

    if (!booking?.changePending) {
      return { applied: false };
    }

    const pending = booking.changePending;
    if (
      !pending.newSegments?.length ||
      pending.newTotalMinor === undefined ||
      pending.deltaMinor === undefined
    ) {
      return { applied: false };
    }

    const now = new Date();
    if (pending.expiresAt.getTime() <= now.getTime()) {
      await this.releasePendingChange(bookingId, session, { paymentId });
      return { applied: false };
    }

    for (let index = 0; index < pending.targets.length; index += 1) {
      const target = pending.targets[index];
      const updated = await this.flights.updateOne(
        {
          _id: target.targetFlightId,
          cabins: { $elemMatch: { _id: target.targetCabinId, held: { $gte: target.count } } },
        },
        { $inc: { 'cabins.$.held': -target.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        // Restore any targets decremented earlier in this loop and release remaining holds
        // so the booking stays on its original segments with consistent seat counters.
        for (const previous of pending.targets.slice(0, index)) {
          await this.flights.updateOne(
            {
              _id: previous.targetFlightId,
              cabins: { $elemMatch: { _id: previous.targetCabinId } },
            },
            { $inc: { 'cabins.$.available': previous.count } },
            { session },
          );
        }
        for (const remaining of pending.targets.slice(index + 1)) {
          await this.flights.updateOne(
            {
              _id: remaining.targetFlightId,
              cabins: { $elemMatch: { _id: remaining.targetCabinId, held: { $gte: remaining.count } } },
            },
            { $inc: { 'cabins.$.available': remaining.count, 'cabins.$.held': -remaining.count } },
            { session },
          );
        }
        await this.bookings.updateOne(
          { _id: bookingId, 'changePending.paymentId': paymentId },
          { $set: { changePending: null, updatedAt: now } },
          { session },
        );
        return { applied: false };
      }
    }

    const changedOldFlightIds: Types.ObjectId[] = [];
    for (const target of pending.targets) {
      const oldSegment = booking.segments[target.segmentIndex];
      if (!oldSegment) {
        throw new AppError('INTERNAL', 'Changed segment index is out of range.', [
          { bookingId: String(bookingId), segmentIndex: target.segmentIndex },
        ]);
      }
      changedOldFlightIds.push(oldSegment.flightId);
      const updated = await this.flights.updateOne(
        {
          _id: oldSegment.flightId,
          cabins: { $elemMatch: { _id: oldSegment.cabinId } },
        },
        { $inc: { 'cabins.$.available': target.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw new AppError('INTERNAL', 'The original flight counters no longer match the booking.', [
          { bookingId: String(bookingId), flightId: String(oldSegment.flightId) },
        ]);
      }
    }

    const remainingSeats = await this.clearChangedSeats(bookingId, changedOldFlightIds, session);
    const newSegments: FlightBookingSegment[] = pending.newSegments;
    const seatCount = booking.heldSeats[0]?.count ?? pending.targets[0]?.count ?? 1;
    const newHeldSeats = newSegments.map((segment) => ({
      flightId: segment.flightId,
      cabinId: segment.cabinId,
      count: seatCount,
    }));

    const firstSegmentCabinId = newSegments[0]?.cabinId ? String(newSegments[0].cabinId) : undefined;
    const updatedPassengers = booking.passengers.map((passenger, index) => {
      const bags = (passenger.extraBags ?? []).map((bag) => ({ weightKg: bag.weightKg }));
      const feeMinor = newSegments.reduce(
        (total, segment) => total + extraBagFeeMinor(bags, segment.baggage as BaggageTerms),
        0,
      );
      const seatAssignments = remainingSeats.get(index);
      const keptSeat =
        firstSegmentCabinId && seatAssignments ? seatAssignments[firstSegmentCabinId] : undefined;
      return {
        name: passenger.name,
        dob: passenger.dob,
        passengerType: passenger.passengerType,
        passportNo: passenger.passportNo,
        extraBags: bags,
        feeMinor,
        ...(keptSeat ? { seatNo: keptSeat } : {}),
        ...(seatAssignments && Object.keys(seatAssignments).length > 0 ? { seatAssignments } : {}),
      };
    });

    const historyEntry: ChangeHistoryEntry = {
      at: now,
      segments: pending.targets.map((target) => ({
        segmentIndex: target.segmentIndex,
        from: booking.segments[target.segmentIndex],
        to: newSegments[target.segmentIndex],
      })),
      deltaMinor: pending.deltaMinor,
      paymentId,
    };

    const swapped = await this.bookings.updateOne(
      { _id: bookingId, status: 'confirmed', 'changePending.paymentId': paymentId },
      {
        $set: {
          segments: newSegments,
          heldSeats: newHeldSeats,
          passengers: updatedPassengers,
          totalMinor: pending.newTotalMinor,
          changePending: null,
          updatedAt: now,
        },
        $push: { changeHistory: historyEntry },
      },
      { session },
    );

    if (swapped.modifiedCount !== 1) {
      throw new AppError('VERSION_CONFLICT', 'The booking changed while settling the flight change.', [
        { bookingId: String(bookingId) },
      ]);
    }

    return {
      applied: true,
      userId: String(booking.userId),
      reference: booking.reference,
    };
  }

  /**
   * FLT-27 step 4: atomically claim and clear `changePending`, then release every
   * target hold (`available +n, held -n`). Original confirmed booking stays intact.
   */
  async releasePendingChange(
    bookingId: Types.ObjectId,
    session: ClientSession,
    filter?: { onlyIfExpiredAt?: Date; paymentId?: Types.ObjectId },
  ): Promise<boolean> {
    const query: Record<string, unknown> = {
      _id: bookingId,
      changePending: { $ne: null },
    };
    if (filter?.onlyIfExpiredAt) {
      query['changePending.expiresAt'] = { $lte: filter.onlyIfExpiredAt };
    }
    if (filter?.paymentId) {
      query['changePending.paymentId'] = filter.paymentId;
    }

    const before = await this.bookings
      .findOneAndUpdate(
        query,
        { $set: { changePending: null, updatedAt: new Date() } },
        { returnDocument: 'before', session },
      )
      .lean<FlightBookingModel | null>()
      .exec();

    const targets = before?.changePending?.targets;
    if (!targets?.length) {
      return false;
    }

    for (const target of targets) {
      const updated = await this.flights.updateOne(
        {
          _id: target.targetFlightId,
          cabins: { $elemMatch: { _id: target.targetCabinId, held: { $gte: target.count } } },
        },
        { $inc: { 'cabins.$.available': target.count, 'cabins.$.held': -target.count } },
        { session },
      );
      if (updated.modifiedCount !== 1) {
        throw new AppError('INTERNAL', 'The target change hold counters no longer match.', [
          { bookingId: String(bookingId), flightId: String(target.targetFlightId) },
        ]);
      }
    }

    return true;
  }

  private async clearChangedSeats(
    bookingId: Types.ObjectId,
    changedOldFlightIds: readonly Types.ObjectId[],
    session: ClientSession,
  ): Promise<Map<number, Record<string, string>>> {
    if (changedOldFlightIds.length > 0) {
      await this.seats.deleteMany(
        { bookingId, flightId: { $in: [...changedOldFlightIds] } },
        { session },
      );
    }
    const remaining = await this.seats.find({ bookingId }, { session }).toArray();
    const byPassenger = new Map<number, Record<string, string>>();
    for (const seat of remaining) {
      if (typeof seat.passengerIndex === 'number' && typeof seat.seatNo === 'string' && seat.cabinId) {
        const entry = byPassenger.get(seat.passengerIndex) ?? {};
        entry[String(seat.cabinId)] = seat.seatNo;
        byPassenger.set(seat.passengerIndex, entry);
      }
    }
    return byPassenger;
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
    const flight = (await this.flights.findOne(
      { _id: flightId },
      { projection: { cabins: 1 }, session },
    )) as FlightCounterDocument | null;

    const cabin = flight?.cabins.find((candidate) => candidate._id.equals(cabinId));
    if (!cabin) {
      throw new AppError('NOT_FOUND', 'Cabin not found.', [
        { flightId: String(flightId), cabinId: String(cabinId) },
      ]);
    }

    const delta = newCapacity - cabin.capacity;
    if (delta === 0) {
      return;
    }
    if (cabin.available + delta < 0) {
      throw new AppError('CAPACITY_BELOW_BOOKED', 'That capacity is below the seats already booked.', [
        { flightId: String(flightId), cabinId: String(cabinId) },
      ]);
    }

    const updated = await this.flights.updateOne(
      {
        _id: flightId,
        status: 'scheduled',
        cabins: {
          $elemMatch: {
            _id: cabinId,
            capacity: cabin.capacity,
            ...(delta < 0 ? { available: { $gte: -delta } } : {}),
          },
        },
      },
      { $inc: { 'cabins.$.capacity': delta, 'cabins.$.available': delta } },
      { session },
    );
    if (updated.modifiedCount !== 1) {
      throw new AppError('CAPACITY_BELOW_BOOKED', 'That cabin changed while the edit was applied.', [
        { flightId: String(flightId), cabinId: String(cabinId) },
      ]);
    }

    if (delta < 0) {
      const assigned = await this.seats
        .find(
          { flightId, cabinId },
          { projection: { _id: 1, bookingId: 1, passengerIndex: 1, seatNo: 1 }, session },
        )
        .toArray();
      const stale = assigned.filter((seat) => seat.seatNo && !isSeatWithinCapacity(seat.seatNo, newCapacity));
      if (stale.length > 0) {
        await this.seats.deleteMany({ _id: { $in: stale.map((seat) => seat._id) } }, { session });
        const cabinKey = String(cabinId);
        for (const seat of stale) {
          if (typeof seat.passengerIndex !== 'number') continue;
          await this.bookings.updateOne(
            {
              _id: seat.bookingId,
              [`passengers.${seat.passengerIndex}.seatNo`]: seat.seatNo,
              'segments.0.cabinId': cabinId,
            },
            { $unset: { [`passengers.${seat.passengerIndex}.seatNo`]: '' } },
            { session },
          );
          await this.bookings.updateOne(
            { _id: seat.bookingId },
            { $unset: { [`passengers.${seat.passengerIndex}.seatAssignments.${cabinKey}`]: '' } },
            { session },
          );
        }
      }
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
    // The guard and the disambiguation below must agree on the window, or a
    // flight departing inside the Departed cron's lag is sold here and rejected
    // a few lines later (`PLAN.md` 8.7).
    const bookableUntil = new Date(now.getTime() + DEPARTURE_GUARD_MS);
    const taken = await this.flights.findOneAndUpdate(
      {
        _id: flightId,
        status: 'scheduled',
        departureUtc: { $gt: bookableUntil },
        cabins: { $elemMatch: { _id: cabinId, available: { $gte: count } } },
      },
      { $inc: { 'cabins.$.available': -count, 'cabins.$.held': count } },
      { returnDocument: 'after', session },
    );

    if (taken) {
      return;
    }

    const flight = (await this.flights.findOne(
      { _id: flightId },
      { projection: { status: 1, departureUtc: 1, cabins: 1 }, session },
    )) as FlightCounterDocument | null;

    if (!flight || flight.status !== 'scheduled') {
      throw new AppError('FLIGHT_NOT_BOOKABLE', 'That flight is not scheduled.', [
        { flightId: String(flightId) },
      ]);
    }
    if (flight.departureUtc.getTime() <= bookableUntil.getTime()) {
      throw new AppError('FLIGHT_DEPARTING', 'That flight is departing.', [
        { flightId: String(flightId) },
      ]);
    }
    throw new AppError('INSUFFICIENT_SEATS', 'Not enough seats remain in that cabin.', [
      { flightId: String(flightId), cabinId: String(cabinId), requested: count },
    ]);
  }
}

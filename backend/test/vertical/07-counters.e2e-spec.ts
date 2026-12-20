import { Types } from 'mongoose';

import { FlightInventoryService } from '../../src/modules/flights/inventory/flight-inventory.service';
import { TransactionRunner } from '../../src/common/transactions/transaction-runner.service';
import { Harness, createHarness, registerUser, RegisteredUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';

/**
 * Gate B spec 7 (`PLAN.md` 4.1): confirm leaves
 * `available = capacity - booked - held`, and `booked` is derived, never stored
 * (`docs/design/modules.md` 3).
 *
 * P7's payments module has not landed, so this spec drives the two writes P7's
 * transition will make - the conditional status change and `inventory.confirm` -
 * through the same `TransactionRunner` and session the webhook will use.
 */
describe('Vertical spec 7 - seat counters after confirm, expiry and cancel', () => {
  let harness: Harness;
  let seeds: FlightSeeds;
  let inventory: FlightInventoryService;
  let runner: TransactionRunner;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
    inventory = harness.app.get(FlightInventoryService);
    runner = harness.app.get(TransactionRunner);
  });

  afterAll(async () => {
    await harness?.close();
  });

  async function hold(
    user: RegisteredUser,
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    seats: number,
  ): Promise<string> {
    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [{ flightId: String(flightId), cabinId: String(cabinId) }],
        passengerCounts: { adults: seats, children: 0, infants: 0 },
      })
      .expect(201);
    return response.body.bookingId as string;
  }

  async function counter(flightId: Types.ObjectId, cabinId: Types.ObjectId) {
    const flight = await harness.connection.collection('flights').findOne({ _id: flightId });
    return ((flight?.cabins ?? []) as Array<Record<string, number>>).find(
      (cabin) => String(cabin._id) === String(cabinId),
    ) as { capacity: number; available: number; held: number };
  }

  function assertInvariant(cabin: { capacity: number; available: number; held: number }, booked: number) {
    expect(cabin.available).toBe(cabin.capacity - booked - cabin.held);
    expect(cabin.available).toBeGreaterThanOrEqual(0);
    expect(cabin.held).toBeGreaterThanOrEqual(0);
    expect(cabin.available + cabin.held).toBeLessThanOrEqual(cabin.capacity);
  }

  it('confirm moves held seats to booked and leaves available = capacity - booked - held', async () => {
    const user = await registerUser(harness);
    const bookingId = await hold(user, seeds.secondOutboundFlightId, seeds.secondOutboundCabinId, 2);

    await runner.run(async (session) => {
      const moved = await harness.connection.collection('flight_bookings').updateOne(
        { _id: new Types.ObjectId(bookingId), status: 'pending_payment' },
        { $set: { status: 'confirmed' } },
        { session },
      );
      if (moved.modifiedCount !== 1) {
        throw new Error('The booking did not move to confirmed.');
      }
      await inventory.confirm(new Types.ObjectId(bookingId), session);
    });

    const cabin = await counter(seeds.secondOutboundFlightId, seeds.secondOutboundCabinId);
    expect(cabin).toMatchObject({ capacity: 5, available: 3, held: 0 });
    assertInvariant(cabin, 2);
  });

  it('expiry frees exactly the seats the hold recorded', async () => {
    const user = await registerUser(harness);
    const bookingId = await hold(user, seeds.outboundFlightId, seeds.outboundCabinId, 1);

    const before = await counter(seeds.outboundFlightId, seeds.outboundCabinId);
    expect(before).toMatchObject({ capacity: 5, available: 4, held: 1 });

    await runner.run(async (session) => {
      const moved = await harness.connection.collection('flight_bookings').updateOne(
        { _id: new Types.ObjectId(bookingId), status: 'pending_payment' },
        { $set: { status: 'expired' } },
        { session },
      );
      if (moved.modifiedCount !== 1) {
        throw new Error('The booking did not expire.');
      }
      await inventory.release(new Types.ObjectId(bookingId), session);
    });

    const cabin = await counter(seeds.outboundFlightId, seeds.outboundCabinId);
    expect(cabin).toMatchObject({ capacity: 5, available: 5, held: 0 });
    assertInvariant(cabin, 0);
  });

  it('cancel returns sold seats, and the preview changes nothing', async () => {
    const user = await registerUser(harness);
    const bookingId = await hold(user, seeds.returnFlightId, seeds.returnCabinId, 2);

    await runner.run(async (session) => {
      const moved = await harness.connection.collection('flight_bookings').updateOne(
        { _id: new Types.ObjectId(bookingId), status: 'pending_payment' },
        { $set: { status: 'confirmed' } },
        { session },
      );
      if (moved.modifiedCount !== 1) {
        throw new Error('The booking did not move to confirmed.');
      }
      await inventory.confirm(new Types.ObjectId(bookingId), session);
    });

    const confirmed = await counter(seeds.returnFlightId, seeds.returnCabinId);
    expect(confirmed).toMatchObject({ capacity: 5, available: 3, held: 0 });

    const preview = await user.agent
      .post(`/api/flight-bookings/${bookingId}/cancel`)
      .send({ confirm: false })
      .expect(200);

    expect(preview.body.preview).toBe(true);
    expect(preview.body.refundMinor + preview.body.feeMinor).toBe(preview.body.totalMinor);
    expect(await counter(seeds.returnFlightId, seeds.returnCabinId)).toMatchObject({
      capacity: 5,
      available: 3,
      held: 0,
    });

    const cancelled = await user.agent
      .post(`/api/flight-bookings/${bookingId}/cancel`)
      .send({ confirm: true })
      .expect(200);

    expect(cancelled.body).toMatchObject({ status: 'cancelled', preview: false });
    const cabin = await counter(seeds.returnFlightId, seeds.returnCabinId);
    expect(cabin).toMatchObject({ capacity: 5, available: 5, held: 0 });
    assertInvariant(cabin, 0);

    // FLT-26: the passenger hears about the cancellation through P1's writer.
    const notification = await harness.connection
      .collection('notifications')
      .findOne({ userId: new Types.ObjectId(user.id), type: 'booking_cancelled' });
    expect(notification?.payload).toMatchObject({
      bookingType: 'flight',
      bookingId,
      status: 'cancelled',
    });
  });

  it('refuses to cancel a booking that is not confirmed, with its current status', async () => {
    const user = await registerUser(harness);
    const bookingId = await hold(user, seeds.outboundFlightId, seeds.outboundCabinId, 1);

    const response = await user.agent
      .post(`/api/flight-bookings/${bookingId}/cancel`)
      .send({ confirm: true })
      .expect(409);

    expect(response.body.error).toBe('VERSION_CONFLICT');
    expect(response.body.details).toContainEqual({ currentStatus: 'pending_payment' });

    const cabin = await counter(seeds.outboundFlightId, seeds.outboundCabinId);
    expect(cabin.held).toBe(1);
  });

  it('treats a second release as a no-op instead of inflating available', async () => {
    const user = await registerUser(harness);
    const bookingId = await hold(user, seeds.returnFlightId, seeds.returnCabinId, 1);

    const release = () =>
      runner.run(async (session) => {
        await inventory.release(new Types.ObjectId(bookingId), session);
      });

    await runner.run(async (session) => {
      const moved = await harness.connection.collection('flight_bookings').updateOne(
        { _id: new Types.ObjectId(bookingId), status: 'pending_payment' },
        { $set: { status: 'expired' } },
        { session },
      );
      if (moved.modifiedCount !== 1) {
        throw new Error('The booking did not expire.');
      }
      await inventory.release(new Types.ObjectId(bookingId), session);
    });

    const afterFirst = await counter(seeds.returnFlightId, seeds.returnCabinId);
    expect(afterFirst).toMatchObject({ capacity: 5, available: 5, held: 0 });

    // The sweep runs its pass and the cancel path runs another: the counters
    // must not move the second time (modules.md 3).
    await release();
    await release();

    const afterRepeats = await counter(seeds.returnFlightId, seeds.returnCabinId);
    expect(afterRepeats).toEqual(afterFirst);
    assertInvariant(afterRepeats, 0);

    const stored = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(bookingId) });
    expect(stored?.held).toBe(false);
    expect(stored?.heldSeats).toEqual([]);
  });
});

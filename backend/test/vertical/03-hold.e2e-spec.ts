import { Types } from 'mongoose';

import { Harness, createHarness, registerUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';

/**
 * Gate B spec 3 (`PLAN.md` 4.1): hold three seats. FLT-22 fixes the booking's
 * Pending Payment state, the ten-minute expiry and the counter movement; FLT-12
 * fixes the infant's 10% fare and its zero seats.
 */
describe('Vertical spec 3 - hold seats', () => {
  let harness: Harness;
  let seeds: FlightSeeds;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('holds three seats atomically and answers with the Pending Payment booking', async () => {
    const user = await registerUser(harness);

    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [
          { flightId: String(seeds.outboundFlightId), cabinId: String(seeds.outboundCabinId) },
        ],
        passengerCounts: { adults: 2, children: 1, infants: 0 },
      })
      .expect(201);

    expect(response.body).toMatchObject({
      type: 'one_way',
      status: 'pending_payment',
      totalMinor: 73_500,
      passengerCounts: { adults: 2, children: 1, infants: 0 },
    });
    expect(response.body.reference).toBeUndefined();
    expect(response.body.bookingId).toBeTruthy();

    const holdExpiry = new Date(response.body.holdExpiresAt).getTime();
    expect(holdExpiry).toBeGreaterThan(Date.now() + 9 * 60 * 1000);
    expect(holdExpiry).toBeLessThanOrEqual(Date.now() + 10 * 60 * 1000 + 5_000);

    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: seeds.outboundFlightId });
    const economy = ((flight?.cabins ?? []) as Array<Record<string, number>>).find(
      (cabin) => cabin._id.toString() === String(seeds.outboundCabinId),
    );
    expect(economy).toMatchObject({ capacity: 5, available: 2, held: 3 });

    const booking = await harness.connection
      .collection('flight_bookings')
      .findOne({ _id: new Types.ObjectId(response.body.bookingId) });
    expect(booking?.held).toBe(true);
    const heldSeats = booking?.heldSeats as Array<{
      flightId: { toString(): string };
      cabinId: { toString(): string };
      count: number;
    }>;
    expect(
      heldSeats.map((seat) => ({
        flightId: seat.flightId.toString(),
        cabinId: seat.cabinId.toString(),
        count: seat.count,
      })),
    ).toEqual([
      {
        flightId: String(seeds.outboundFlightId),
        cabinId: String(seeds.outboundCabinId),
        count: 3,
      },
    ]);
  });

  it('charges an infant 10% and takes no seat for it', async () => {
    const user = await registerUser(harness);

    const response = await user.agent
      .post('/api/flight-bookings/hold')
      .send({
        segments: [
          {
            flightId: String(seeds.secondOutboundFlightId),
            cabinId: String(seeds.secondOutboundCabinId),
          },
        ],
        passengerCounts: { adults: 1, children: 0, infants: 1 },
      })
      .expect(201);

    // 24,500 for the adult plus 2,450 (10%) for the infant.
    expect(response.body.totalMinor).toBe(26_950);
    expect(response.body.segments[0].priceMinor).toBe(24_500);

    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: seeds.secondOutboundFlightId });
    const economy = ((flight?.cabins ?? []) as Array<Record<string, number>>).find(
      (cabin) => cabin._id.toString() === String(seeds.secondOutboundCabinId),
    );
    expect(economy).toMatchObject({ capacity: 5, available: 4, held: 1 });
  });

  it('refuses a hold without an adult or with more infants than adults', async () => {
    const user = await registerUser(harness);
    const segment = {
      flightId: String(seeds.outboundFlightId),
      cabinId: String(seeds.outboundCabinId),
    };

    const noAdult = await user.agent
      .post('/api/flight-bookings/hold')
      .send({ segments: [segment], passengerCounts: { adults: 0, children: 1, infants: 0 } })
      .expect(400);
    expect(noAdult.body.error).toBe('VALIDATION_FAILED');

    const tooManyInfants = await user.agent
      .post('/api/flight-bookings/hold')
      .send({ segments: [segment], passengerCounts: { adults: 1, children: 0, infants: 2 } })
      .expect(400);
    expect(tooManyInfants.body.error).toBe('VALIDATION_FAILED');
  });
});

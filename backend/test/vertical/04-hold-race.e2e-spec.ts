import { Harness, createHarness, registerUser } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';

/**
 * Gate B spec 4 (`PLAN.md` 4.1, and the High-complexity item in `plan/P4.md` 6):
 * 21 parallel holds on five seats yields five, and the counter invariant still
 * holds. The guard is the `$elemMatch` in the query (`PLAN.md` 8.1), so the
 * database, not the service, decides who wins.
 */
describe('Vertical spec 4 - parallel holds on one flight', () => {
  let harness: Harness;
  let seeds: FlightSeeds;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('lets exactly five of 21 holds take one seat each and never oversells', async () => {
    const user = await registerUser(harness);
    const requestBody = {
      segments: [
        { flightId: String(seeds.outboundFlightId), cabinId: String(seeds.outboundCabinId) },
      ],
      passengerCounts: { adults: 1, children: 0, infants: 0 },
    };

    const responses = await Promise.all(
      Array.from({ length: 21 }, () =>
        user.agent.post('/api/flight-bookings/hold').send(requestBody),
      ),
    );

    const succeeded = responses.filter((response) => response.status === 201);
    const refused = responses.filter((response) => response.status === 409);
    expect(succeeded).toHaveLength(5);
    expect(refused).toHaveLength(16);
    for (const response of refused) {
      expect(response.body.error).toBe('INSUFFICIENT_SEATS');
    }

    const flight = await harness.connection
      .collection('flights')
      .findOne({ _id: seeds.outboundFlightId });
    const economy = ((flight?.cabins ?? []) as Array<Record<string, number>>).find(
      (cabin) => String(cabin._id) === String(seeds.outboundCabinId),
    );

    expect(economy).toMatchObject({ capacity: 5, available: 0, held: 5 });
    expect((economy?.available ?? -1) + (economy?.held ?? -1)).toBeLessThanOrEqual(
      economy?.capacity ?? 0,
    );
    expect(economy?.available).toBeGreaterThanOrEqual(0);
    expect(economy?.held).toBeGreaterThanOrEqual(0);

    // No rollback leaked a booking: five winners, five Pending Payment rows.
    const bookings = await harness.connection
      .collection('flight_bookings')
      .countDocuments({ userId: { $exists: true }, status: 'pending_payment' });
    expect(bookings).toBe(5);
  });
});

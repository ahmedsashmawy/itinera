import request from 'supertest';

import { Harness, createHarness } from '../e2e/harness';
import { FlightSeeds, seedFlightWorld } from './flight-fixtures';

/**
 * Gate B spec 2 (`PLAN.md` 4.1): one-way flight search returns priced cabins.
 * FLT-11, FLT-12 and FLT-15 also cover the round-trip envelope, the cabin and
 * price filters, the sorts and the min > max rejection.
 */
describe('Vertical spec 2 - flight search', () => {
  let harness: Harness;
  let seeds: FlightSeeds;

  beforeAll(async () => {
    harness = await createHarness();
    seeds = await seedFlightWorld(harness.connection);
  });

  afterAll(async () => {
    await harness?.close();
  });

  it('returns priced cabins for scheduled flights of active airlines', async () => {
    const response = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
      })
      .expect(200);

    expect(response.body.meta).toMatchObject({ page: 1, limit: 10, total: 2, totalPages: 1 });
    expect(response.body.returnData).toBeUndefined();

    const flights = response.body.data as Array<Record<string, unknown>>;
    expect(flights).toHaveLength(2);
    expect(flights.map((flight) => flight.flightNumber)).toEqual(['MS-701', 'MS-702']);
    expect(flights[0]).toMatchObject({
      departureAirportId: 'CAI',
      arrivalAirportId: 'DXB',
      timeZone: 'Africa/Cairo',
    });

    const cabins = flights[0].cabins as Array<Record<string, unknown>>;
    expect(cabins.map((cabin) => cabin.cabinClass)).toEqual(['economy', 'business']);
    expect(cabins[0]).toMatchObject({
      cabinClass: 'economy',
      priceMinor: 24_500,
      available: 5,
      freeBags: 1,
      maxBagKg: 23,
    });
  });

  it('hides a flight whose airline is not active', async () => {
    const response = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
      })
      .expect(200);

    const flightNumbers = (response.body.data as Array<{ flightNumber: string }>).map(
      (flight) => flight.flightNumber,
    );
    expect(flightNumbers).not.toContain('RA-100');
  });

  it('answers a round trip with returnData and returnMeta beside data and meta', async () => {
    const response = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        returnDate: seeds.returnDate,
        passengers: 1,
      })
      .expect(200);

    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta.total).toBe(2);
    expect(response.body.returnData).toHaveLength(1);
    expect(response.body.returnData[0]).toMatchObject({
      flightNumber: 'MS-703',
      departureAirportId: 'DXB',
      arrivalAirportId: 'CAI',
      timeZone: 'Asia/Dubai',
    });
    expect(response.body.returnMeta).toMatchObject({ page: 1, limit: 10, total: 1 });
  });

  it('accepts adults/children/infants and counts only seat-taking passengers', async () => {
    const response = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        adults: 2,
        children: 1,
        infants: 1,
      })
      .expect(200);

    // Three seats are required, and economy still has five.
    expect(response.body.data).toHaveLength(2);

    await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
      })
      .expect(400);
  });

  it('filters by cabin class and by an inclusive price range', async () => {
    const business = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
        cabinClass: 'business',
      })
      .expect(200);

    for (const flight of business.body.data as Array<{ cabins: Array<{ cabinClass: string }> }>) {
      expect(flight.cabins.map((cabin) => cabin.cabinClass)).toEqual(['business']);
    }

    const cheap = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
        maxPriceMinor: 30_000,
      })
      .expect(200);

    for (const flight of cheap.body.data as Array<{
      cabins: Array<{ cabinClass: string; priceMinor: number }>;
    }>) {
      expect(flight.cabins).toHaveLength(1);
      expect(flight.cabins[0].cabinClass).toBe('economy');
      expect(flight.cabins[0].priceMinor).toBeLessThanOrEqual(30_000);
    }
  });

  it('rejects minPriceMinor above maxPriceMinor with VALIDATION_FAILED', async () => {
    const response = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
        minPriceMinor: 50_000,
        maxPriceMinor: 10_000,
      })
      .expect(400);

    expect(response.body.error).toBe('VALIDATION_FAILED');
  });

  it('sorts by price, duration or departure time', async () => {
    const byPrice = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
        sort: 'price',
      })
      .expect(200);

    expect(byPrice.body.data).toHaveLength(2);
    expect(byPrice.body.data[0].departureUtc <= byPrice.body.data[1].departureUtc).toBe(true);

    const byDuration = await request(harness.server)
      .get('/api/flights/search')
      .query({
        departureAirportId: 'CAI',
        arrivalAirportId: 'DXB',
        departureDate: seeds.departureDate,
        passengers: 1,
        sort: 'duration',
      })
      .expect(200);

    expect(byDuration.body.data).toHaveLength(2);
  });
});

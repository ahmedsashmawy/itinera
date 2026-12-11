import { Types } from 'mongoose';

import {
  Agent,
  Harness,
  createAdmin,
  createHarness,
  newAgent,
  registerUser,
  resetDatabase,
} from './harness';

/** The read view this suite asserts; only the fields it touches. */
interface DayView {
  _id: string;
  order: number;
  cityId: string;
  dayDate: string;
}

interface CityGroupView {
  groupIndex: number;
  cityId: string;
  dayCount: number;
}

interface CategoryView {
  category: string;
  plannedMinor: number;
}

interface ItineraryView {
  _id: string;
  version: number;
  days: DayView[];
  cityGroups: CityGroupView[];
}

/** ITN-26's rows; only the fields these specs assert. */
interface FlightView {
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
}

interface FlightPageView {
  data: FlightView[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  returnData?: FlightView[];
  returnMeta?: { page: number; limit: number; total: number; totalPages: number };
}

/** ITN-25's response: P6's hotel page plus the stay this lane resolved. */
interface HotelView {
  id: string;
  name: string;
  cityId: string;
  priceMinor: number;
  freeRoomCount: number;
}

interface HotelPageView {
  groupIndex: number;
  cityId: string;
  checkIn: string;
  checkOut: string;
  data: HotelView[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * P8 e2e (docs/plan/P8.md §6). Every assertion here is one of the listed specs:
 * reorder recalculates dates/numbering/totals, a clone is private, attributed and
 * independent, a private itinerary is 403 to another user, public search returns
 * only public non-hidden itineraries with an active owner, a JPY entry converts
 * without the ×100 error, and /public/search resolves before /:id.
 */
describe('itineraries (P8): ITN-01, 03, 05, 07, 08, 09, 10, 12, 14, 16, 18, 20, 21, 25, 26', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h?.close();
  });

  beforeEach(async () => {
    // P1's reference seed plus two cities this suite needs; the harness owns the
    // base rows, so anything else is added here and cleared with them.
    await resetDatabase(h.connection);
    await h.connection
      .collection<{ _id: string; name: string; countryCode: string }>('cities')
      .insertMany([
        { _id: 'tokyo', name: 'Tokyo', countryCode: 'JP' },
        { _id: 'luxor', name: 'Luxor', countryCode: 'EG' },
      ]);
    // P1's FX cache: one row for today, so the service never needs the network.
    await h.connection.collection('exchange_rates').insertOne({
      date: new Date().toISOString().slice(0, 10),
      base: 'USD',
      rates: { USD: 1, JPY: 149.25, EGP: 48.5, EUR: 0.92 },
      fetchedAt: new Date(),
    });
  });

  const createItinerary = (agent: Agent, over: Record<string, unknown> = {}) =>
    agent
      .post('/api/itineraries')
      .send({
        title: 'Cairo and Tokyo',
        countries: ['EG', 'JP'],
        startDate: '2027-12-01',
        ...over,
      })
      .expect(201);

  const addDays = async (agent: Agent, id: string, cities: string[]) => {
    let last: { body: ItineraryView } | undefined;
    for (const cityId of cities) {
      last = await agent.post(`/api/itineraries/${id}/days`).send({ cityId }).expect(201);
    }
    return last!;
  };

  /* ------------------------------------------------------------ ITN-01/03 */

  it('creates a private itinerary and rejects an unknown country or an impossible date', async () => {
    const { agent } = await registerUser(h);

    const created = await createItinerary(agent);
    expect(created.body).toMatchObject({
      title: 'Cairo and Tokyo',
      countries: ['EG', 'JP'],
      visibility: 'private',
      version: 1,
      isHidden: false,
      days: [],
      totals: { displayCurrency: 'USD', conversionAvailable: true },
    });
    expect(created.body._id).toMatch(/^[0-9a-f]{24}$/);

    const badCountry = await agent
      .post('/api/itineraries')
      .send({ title: 'Nowhere', countries: ['ZZ'], startDate: '2027-12-01' })
      .expect(400);
    expect(badCountry.body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'countries' }],
    });

    const badDate = await agent
      .post('/api/itineraries')
      .send({ title: 'Bad date', countries: ['EG'], startDate: '2026-02-31' })
      .expect(400);
    expect(badDate.body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'startDate' }],
    });
  });

  it('lists only my itineraries, most recently updated first, page size 10', async () => {
    const { agent } = await registerUser(h);
    const first = await createItinerary(agent, { title: 'First' });
    const second = await createItinerary(agent, { title: 'Second' });

    const list = await agent.get('/api/itineraries').expect(200);
    expect(list.body.meta).toMatchObject({ page: 1, limit: 10, total: 2, totalPages: 1 });
    expect(list.body.data.map((i: { _id: string }) => i._id)).toEqual([
      second.body._id,
      first.body._id,
    ]);
  });

  it('answers 403 to another user and 404 to an absent id', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);
    const created = await createItinerary(owner.agent);

    const forbidden = await other.agent.get(`/api/itineraries/${created.body._id}`).expect(403);
    expect(forbidden.body.error).toBe('FORBIDDEN');

    await other.agent.get(`/api/itineraries/${new Types.ObjectId().toHexString()}`).expect(404);
  });

  it('ACC-11: an admin reads a private itinerary only once it is reported or hidden', async () => {
    const owner = await registerUser(h);
    const admin = await createAdmin(h, `admin-${new Types.ObjectId().toHexString()}@travel.local`);
    const created = await createItinerary(owner.agent);
    const id = created.body._id as string;

    const blocked = await admin.get(`/api/itineraries/${id}`).expect(403);
    expect(blocked.body.error).toBe('FORBIDDEN');
    await admin.get(`/api/itineraries/${id}/pdf`).expect(403);

    await h.connection.collection('reports').insertOne({
      reporterId: new Types.ObjectId(),
      targetType: 'itinerary',
      targetId: new Types.ObjectId(id),
      reason: 'Spam',
      status: 'open',
      createdAt: new Date(),
    });
    const reported = await admin.get(`/api/itineraries/${id}`).expect(200);
    expect(reported.body._id).toBe(id);
    for (const day of reported.body.days ?? []) {
      expect(day.linkedBookings ?? []).toEqual([]);
    }

    const hiddenOne = await createItinerary(owner.agent);
    await admin.get(`/api/itineraries/${hiddenOne.body._id}`).expect(403);
    await h.connection
      .collection('itineraries')
      .updateOne({ _id: new Types.ObjectId(hiddenOne.body._id as string) }, { $set: { isHidden: true } });
    await admin.get(`/api/itineraries/${hiddenOne.body._id}`).expect(200);
  });

  /* ---------------------------------------------------------- ITN-05/07/08/09 */

  it('adds days, derives dayDate, groups consecutive cities and renumbers after a delete', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;

    const withDays = await addDays(agent, id, ['cairo', 'cairo', 'new_york']);

    expect(withDays.body.days.map((d: DayView) => d.dayDate)).toEqual([
      '2027-12-01',
      '2027-12-02',
      '2027-12-03',
    ]);
    expect(withDays.body.cityGroups).toMatchObject([
      {
        groupIndex: 0,
        cityId: 'cairo',
        dayCount: 2,
        fromDate: '2027-12-01',
        toDate: '2027-12-02',
        dayIds: withDays.body.days.slice(0, 2).map((d: DayView) => d._id),
        subtotalByCurrency: {},
      },
      {
        groupIndex: 1,
        cityId: 'new_york',
        dayCount: 1,
        fromDate: '2027-12-03',
        toDate: '2027-12-03',
        dayIds: [withDays.body.days[2]._id],
      },
    ]);
    expect(withDays.body).not.toHaveProperty('groups');

    const dayToDelete = withDays.body.days[0]._id;
    const afterDelete = await agent
      .delete(`/api/itineraries/${id}/days/${dayToDelete}`)
      .expect(200);
    expect(afterDelete.body.days.map((d: DayView) => [d.order, d.cityId, d.dayDate])).toEqual([
      [1, 'cairo', '2027-12-01'],
      [2, 'new_york', '2027-12-02'],
    ]);
  });

  it('reorders with the version guard: dates, numbering and groups all move', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDays = await addDays(agent, id, ['cairo', 'cairo', 'new_york']);
    const version = withDays.body.version;
    const dubai = withDays.body.days[2];

    const reordered = await agent
      .patch(`/api/itineraries/${id}/days/reorder`)
      .send({ dayId: dubai._id, newOrder: 1, version })
      .expect(200);

    expect(reordered.body.days.map((d: DayView) => [d.order, d.cityId, d.dayDate])).toEqual([
      [1, 'new_york', '2027-12-01'],
      [2, 'cairo', '2027-12-02'],
      [3, 'cairo', '2027-12-03'],
    ]);
    expect(reordered.body.cityGroups.map((g: CityGroupView) => [g.groupIndex, g.cityId, g.dayCount])).toEqual([
      [0, 'new_york', 1],
      [1, 'cairo', 2],
    ]);

    const stale = await agent
      .patch(`/api/itineraries/${id}/days/reorder`)
      .send({ dayId: dubai._id, newOrder: 3, version })
      .expect(409);
    expect(stale.body.error).toBe('VERSION_CONFLICT');

    expect(
      (await agent.get(`/api/itineraries/${id}`).expect(200)).body.days[0].cityId,
    ).toBe('new_york');
  });

  it('refuses a day whose city is not in Cities.csv', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const res = await agent
      .post(`/api/itineraries/${created.body._id}/days`)
      .send({ cityId: 'atlantis' })
      .expect(400);
    expect(res.body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'cityId' }],
    });
  });

  /* -------------------------------------------------------------- ITN-10 */

  it('adds, edits and deletes an activity through the child routes', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;

    const added = await agent
      .post(`/api/itineraries/${id}/days/${dayId}/activities`)
      .send({
        name: 'Egyptian Museum',
        description: 'Two hours in the morning.',
        time: '09:30',
        costMinor: 25000,
        currency: 'EGP',
      })
      .expect(201);
    const activityId = added.body.days[0].activities[0]._id;
    expect(added.body.days[0].activities[0]).toMatchObject({
      name: 'Egyptian Museum',
      time: '09:30',
      costMinor: 25000,
      currency: 'EGP',
      images: [],
    });

    const edited = await agent
      .patch(`/api/activities/${activityId}`)
      .send({ name: 'Grand Egyptian Museum' })
      .expect(200);
    expect(edited.body.days[0].activities[0].name).toBe('Grand Egyptian Museum');

    const removed = await agent.delete(`/api/activities/${activityId}`).expect(200);
    expect(removed.body.days[0].activities).toEqual([]);
  });

  it('rejects an unsupported activity currency with 400 INVALID_CURRENCY', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['cairo']);
    const res = await agent
      .post(`/api/itineraries/${id}/days/${withDay.body.days[0]._id}/activities`)
      .send({ name: 'Tour', description: 'x', costMinor: 100, currency: 'ZZZ' })
      .expect(400);
    expect(res.body.error).toBe('INVALID_CURRENCY');
  });

  /* ---------------------------------------------------------- ITN-14/16/18 */

  it('composes the budget: categories, activities, transport only in the grand total', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;

    await agent
      .post(`/api/itineraries/${id}/days/${dayId}/budgets`)
      .send({ category: 'food', amountMinor: 1000, currency: 'USD' })
      .expect(201);
    await agent
      .post(`/api/itineraries/${id}/days/${dayId}/activities`)
      .send({ name: 'Museum', description: 'x', costMinor: 500, currency: 'USD' })
      .expect(201);
    await agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send({
        mode: 'train',
        fromCityId: 'cairo',
        toCityId: 'luxor',
        amountMinor: 2000,
        currency: 'USD',
        dayId,
      })
      .expect(201);

    const summary = await agent.get(`/api/itineraries/${id}/budget-summary`).expect(200);
    const food = summary.body.byCategory.find((c: CategoryView) => c.category === 'food');
    const activities = summary.body.byCategory.find((c: CategoryView) => c.category === 'activities');
    expect(food.plannedMinor).toBe(1000);
    expect(activities.plannedMinor).toBe(500);
    expect(summary.body.transportMinor).toBe(2000);
    expect(summary.body.grandTotalMinor).toBe(3500);
    expect(summary.body).toMatchObject({ displayCurrency: 'USD', conversionAvailable: true });
    expect(summary.body.rateDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('converts a JPY budget without the ×100 bug, and rejects an unknown currency', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['tokyo']);
    const dayId = withDay.body.days[0]._id;

    await agent
      .post(`/api/itineraries/${id}/days/${dayId}/budgets`)
      .send({ category: 'food', amountMinor: 1500, currency: 'JPY' })
      .expect(201);

    const summary = await agent.get(`/api/itineraries/${id}/budget-summary`).expect(200);
    expect(summary.body.byCategory.find((c: CategoryView) => c.category === 'food').plannedMinor).toBe(1005);

    const unknown = await agent
      .post(`/api/itineraries/${id}/days/${dayId}/budgets`)
      .send({ category: 'food', amountMinor: 1, currency: 'ZZZ' })
      .expect(400);
    expect(unknown.body.error).toBe('INVALID_CURRENCY');
  });

  it('edits and deletes a budget entry and a transport cost', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;

    const budget = await agent
      .post(`/api/itineraries/${id}/days/${dayId}/budgets`)
      .send({ category: 'food', amountMinor: 1000, currency: 'USD' })
      .expect(201);
    const budgetId = budget.body.days[0].budgets[0]._id;
    const edited = await agent
      .patch(`/api/budgets/${budgetId}`)
      .send({ amountMinor: 2500 })
      .expect(200);
    expect(edited.body.days[0].budgets[0].amountMinor).toBe(2500);

    const transport = await agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send({
        mode: 'train',
        fromCityId: 'cairo',
        toCityId: 'luxor',
        amountMinor: 2000,
        currency: 'USD',
        dayId,
      })
      .expect(201);
    const transportId = transport.body.transportCosts[0]._id;
    const transportEdited = await agent
      .patch(`/api/transport-costs/${transportId}`)
      .send({ mode: 'bus' })
      .expect(200);
    expect(transportEdited.body.transportCosts[0].mode).toBe('bus');

    await agent.delete(`/api/budgets/${budgetId}`).expect(200);
    const afterBoth = await agent.delete(`/api/transport-costs/${transportId}`).expect(200);
    expect(afterBoth.body.days[0].budgets).toEqual([]);
    expect(afterBoth.body.transportCosts).toEqual([]);
  });

  it('serves the cached rates at GET /api/reference/exchange-rates', async () => {
    const res = await newAgent(h).get('/api/reference/exchange-rates').expect(200);
    expect(res.body).toMatchObject({ base: 'USD' });
    expect(res.body.rates.JPY).toBe(149.25);
    expect(res.body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  /* ------------------------------------------------------------- ITN-20/21 */

  it('serves /public/search before /:id and returns only public, non-hidden, active-owner rows', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);

    const publicOne = await createItinerary(owner.agent, { title: 'Cherry blossom route' });
    await owner.agent
      .patch(`/api/itineraries/${publicOne.body._id}`)
      .send({ visibility: 'public' })
      .expect(200);
    await addDays(owner.agent, publicOne.body._id, ['new_york', 'cairo']);

    const privateOne = await createItinerary(owner.agent, { title: 'Private cherry plan' });

    const search = await newAgent(h).get('/api/itineraries/public/search?search=cherry').expect(200);
    // P0: the owner join is only a filter; the user document never leaves the API.
    expect(search.body.data[0]).not.toHaveProperty('owner');
    expect(JSON.stringify(search.body)).not.toContain('passwordHash');
    expect(search.body.data.map((i: ItineraryView) => i._id)).toEqual([publicOne.body._id]);
    expect(search.body.meta).toMatchObject({ page: 1, limit: 10, total: 1 });

    // Duration filter: one day in, the two-day itinerary matches; nothing has one day.
    const tooShort = await newAgent(h).get('/api/itineraries/public/search?maxDays=1').expect(200);
    expect(tooShort.body.data).toEqual([]);

    // A private itinerary never leaks through the public detail route.
    await newAgent(h).get(`/api/itineraries/public/${privateOne.body._id}`).expect(404);
    await newAgent(h).get(`/api/itineraries/public/${publicOne.body._id}`).expect(200);
    await other.agent.get(`/api/itineraries/${privateOne.body._id}`).expect(403);

    // Hidden public itineraries disappear even though visibility stays public.
    await h.connection.db!.collection('itineraries').updateOne(
      { _id: new Types.ObjectId(publicOne.body._id) },
      { $set: { isHidden: true } },
    );
    await newAgent(h).get(`/api/itineraries/public/${publicOne.body._id}`).expect(404);
    expect(
      (await newAgent(h).get('/api/itineraries/public/search?search=cherry').expect(200)).body.data,
    ).toEqual([]);
  });

  it('clones a public itinerary into a private, attributed, independent copy', async () => {
    const author = await registerUser(h);
    const cloner = await registerUser(h);

    const source = await createItinerary(author.agent, { title: 'Shared route' });
    await author.agent
      .patch(`/api/itineraries/${source.body._id}`)
      .send({ visibility: 'public' })
      .expect(200);
    const withDays = await addDays(author.agent, source.body._id, ['cairo', 'new_york']);
    const dayId = withDays.body.days[0]._id;
    await author.agent
      .post(`/api/itineraries/${source.body._id}/days/${dayId}/budgets`)
      .send({ category: 'food', amountMinor: 800, currency: 'USD' })
      .expect(201);
    await author.agent
      .post(`/api/itineraries/${source.body._id}/days/${dayId}/activities`)
      .send({ name: 'Nile walk', description: 'Evening.' })
      .expect(201);

    const clone = await cloner.agent
      .post(`/api/itineraries/${source.body._id}/clone`)
      .expect(201);

    expect(clone.body).toMatchObject({
      title: 'Shared route',
      visibility: 'private',
      version: 1,
      sourceItineraryId: source.body._id,
      sourceAuthorId: author.id,
    });
    expect(clone.body.days).toHaveLength(2);
    expect(clone.body.days[0].budgets[0]).toMatchObject({ category: 'food', amountMinor: 800 });
    expect(clone.body.days[0].activities[0]).toMatchObject({ name: 'Nile walk' });

    // Independent: deleting the source leaves the clone untouched.
    await author.agent.delete(`/api/itineraries/${source.body._id}`).expect(200);
    const stillThere = await cloner.agent.get(`/api/itineraries/${clone.body._id}`).expect(200);
    expect(stillThere.body.days).toHaveLength(2);

    // A private itinerary cannot be cloned.
    const privateOne = await createItinerary(author.agent);
    await cloner.agent.post(`/api/itineraries/${privateOne.body._id}/clone`).expect(404);
  });
  /* -------------------------------------------------------------- ITN-26 */

  /**
   * Two airports in Tokyo, one in Cairo and one in Luxor. Cairo is the chosen
   * origin in every case, so "any airport in the city of day 1" means both NRT
   * and HND, and the Cairo/Luxor rows must never appear.
   */
  const seedFlights = async () => {
    const airlineId = new Types.ObjectId();
    await h.connection.db!.collection('airlines').insertOne({
      _id: airlineId,
      name: 'EgyptAir',
      code: 'MS',
      isActive: true,
    });
    await h.connection
      .collection<{
        _id: string;
        name: string;
        cityId: string;
        countryCode: string;
        timeZone: string;
      }>('airports')
      .insertMany([
        {
          _id: 'CAI',
          name: 'Cairo International',
          cityId: 'cairo',
          countryCode: 'EG',
          timeZone: 'Africa/Cairo',
        },
        { _id: 'NRT', name: 'Narita', cityId: 'tokyo', countryCode: 'JP', timeZone: 'Asia/Tokyo' },
        { _id: 'HND', name: 'Haneda', cityId: 'tokyo', countryCode: 'JP', timeZone: 'Asia/Tokyo' },
        { _id: 'LXR', name: 'Luxor', cityId: 'luxor', countryCode: 'EG', timeZone: 'Africa/Cairo' },
      ]);

    const cabin = (priceMinor: number) => ({
      _id: new Types.ObjectId(),
      cabinClass: 'economy',
      capacity: 180,
      available: 40,
      held: 0,
      priceMinor,
      freeBags: 1,
      maxBagKg: 23,
    });
    const flight = (
      flightNumber: string,
      departureAirportId: string,
      arrivalAirportId: string,
      departureUtc: string,
      arrivalUtc: string,
      priceMinor: number,
    ) => ({
      _id: new Types.ObjectId(),
      airlineId,
      flightNumber,
      departureAirportId,
      arrivalAirportId,
      departureUtc: new Date(departureUtc),
      arrivalUtc: new Date(arrivalUtc),
      durationMin: 660,
      status: 'scheduled',
      cabins: [cabin(priceMinor)],
    });

    await h.connection.db!.collection('flights').insertMany([
      // Outbound on the itinerary's first day, in Cairo's zone (UTC+2).
      flight('MS-964', 'CAI', 'NRT', '2027-12-01T06:00:00.000Z', '2027-12-01T17:00:00.000Z', 42000),
      flight('MS-970', 'CAI', 'HND', '2027-12-01T09:00:00.000Z', '2027-12-01T20:00:00.000Z', 51000),
      // Return on the last day, in Tokyo's zone (UTC+9).
      flight('MS-965', 'NRT', 'CAI', '2027-12-03T01:00:00.000Z', '2027-12-03T12:00:00.000Z', 43000),
      flight('MS-971', 'HND', 'CAI', '2027-12-03T03:00:00.000Z', '2027-12-03T14:00:00.000Z', 52000),
      // Another city, and a tokyo-to-tokyo hop: neither is part of the answer.
      flight('MS-200', 'CAI', 'LXR', '2027-12-01T06:00:00.000Z', '2027-12-01T07:00:00.000Z', 5000),
      flight('MS-201', 'NRT', 'HND', '2027-12-01T06:00:00.000Z', '2027-12-01T07:00:00.000Z', 5000),
    ]);
  };

  it('answers flights from a chosen origin to every airport of day 1, outbound and back (ITN-26)', async () => {
    const { agent } = await registerUser(h);
    await seedFlights();
    const created = await createItinerary(agent, { countries: ['JP'] });
    const id = created.body._id;
    await addDays(agent, id, ['tokyo', 'tokyo', 'cairo']);

    const roundTrip = await agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI`)
      .expect(200);
    const view = roundTrip.body as FlightPageView;

    // Both Tokyo airports, in departure order, on the itinerary's first day.
    expect(view.meta).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
    expect(view.data.map((flight) => [flight.flightNumber, flight.arrivalAirportId])).toEqual([
      ['MS-964', 'NRT'],
      ['MS-970', 'HND'],
    ]);
    expect(view.data[0].departureUtc).toBe('2027-12-01T06:00:00.000Z');

    // The return leg defaults to the last day (startDate + 2) and comes back from
    // each destination airport to the chosen origin.
    expect(view.returnMeta).toEqual({ page: 1, limit: 10, total: 2, totalPages: 1 });
    expect(view.returnData?.map((flight) => [flight.flightNumber, flight.departureAirportId])).toEqual(
      [
        ['MS-965', 'NRT'],
        ['MS-971', 'HND'],
      ],
    );

    // One-way drops the return legs entirely.
    const oneWay = await agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI&direction=one_way`)
      .expect(200);
    expect((oneWay.body as FlightPageView).data).toHaveLength(2);
    expect(oneWay.body).not.toHaveProperty('returnData');

    // Explicit dates override the defaults; a return before the outbound is 400.
    const overridden = await agent
      .get(
        `/api/itineraries/${id}/flights?originAirportId=CAI&outboundDate=2027-12-01&returnDate=2027-12-03`,
      )
      .expect(200);
    expect((overridden.body as FlightPageView).returnData).toHaveLength(2);
    await agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI&returnDate=2026-11-30`)
      .expect(400);
    await agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI&direction=one_way&returnDate=2027-12-03`)
      .expect(400);

    // Page 2 of a two-row union is empty, and the meta still reports the union.
    const pageTwo = await agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI&page=2`)
      .expect(200);
    expect((pageTwo.body as FlightPageView).data).toEqual([]);
    expect((pageTwo.body as FlightPageView).meta).toMatchObject({ page: 2, total: 2 });
  });

  it('rejects an unknown origin, an empty day-1 city and another user’s private itinerary (ITN-26)', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);
    await seedFlights();

    const created = await createItinerary(owner.agent, { countries: ['US'] });
    const id = created.body._id;
    await addDays(owner.agent, id, ['new_york']);

    // New York has no seeded airport: an empty page, not an error.
    const empty = await owner.agent
      .get(`/api/itineraries/${id}/flights?originAirportId=CAI`)
      .expect(200);
    expect((empty.body as FlightPageView).data).toEqual([]);
    expect((empty.body as FlightPageView).meta).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });

    const unknown = await owner.agent
      .get(`/api/itineraries/${id}/flights?originAirportId=ZZZ`)
      .expect(404);
    expect(unknown.body).toMatchObject({ error: 'NOT_FOUND' });

    // Another user sees a private itinerary as 403 and a public one as normal.
    await other.agent.get(`/api/itineraries/${id}/flights?originAirportId=CAI`).expect(403);
    await owner.agent
      .patch(`/api/itineraries/${id}`)
      .send({ visibility: 'public' })
      .expect(200);
    await other.agent.get(`/api/itineraries/${id}/flights?originAirportId=CAI`).expect(200);
  });

  /* -------------------------------------------------------------- ITN-12 */

  // A real 1x1 PNG: MediaService checks magic bytes, not the file extension.
  const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );

  const createActivity = async (agent: Agent) => {
    const created = await createItinerary(agent, { countries: ['EG'] });
    const itineraryId = created.body._id as string;
    const withDay = await addDays(agent, itineraryId, ['cairo']);
    const added = await agent
      .post(`/api/itineraries/${itineraryId}/days/${withDay.body.days[0]._id}/activities`)
      .send({ name: 'Khan el-Khalili', description: 'Evening walk.' })
      .expect(201);
    return { itineraryId, activityId: added.body.days[0].activities[0]._id as string };
  };

  it('attaches and removes an activity image through the shared media service (ITN-12)', async () => {
    const { agent } = await registerUser(h);
    const { itineraryId, activityId } = await createActivity(agent);

    const uploaded = await agent
      .post(`/api/activities/${activityId}/images`)
      .attach('file', PNG, { filename: 'museum.png', contentType: 'image/png' })
      .expect(201);

    expect(uploaded.body.image).toMatchObject({
      ownerType: 'activity',
      ownerId: activityId,
      mime: 'image/png',
      sizeBytes: PNG.length,
    });
    expect(uploaded.body.image.url).toContain(`/uploads/activity/${activityId}/`);
    expect(uploaded.body.images).toEqual([uploaded.body.image.url]);

    // The activity mirrors the media rows, so the two cannot disagree.
    const read = await agent.get(`/api/itineraries/${itineraryId}`).expect(200);
    expect(read.body.days[0].activities[0].images).toEqual([uploaded.body.image.url]);

    const deleted = await agent
      .delete(`/api/activities/${activityId}/images/${uploaded.body.image._id}`)
      .expect(200);
    expect(deleted.body).toEqual({ deleted: true, images: [] });

    const after = await agent.get(`/api/itineraries/${itineraryId}`).expect(200);
    expect(after.body.days[0].activities[0].images).toEqual([]);

    // The row is gone, so the same id is now a 404 rather than a silent success.
    await agent
      .delete(`/api/activities/${activityId}/images/${uploaded.body.image._id}`)
      .expect(404);
  });

  it('rejects a missing or non-image upload and caps an activity at five images (ITN-12)', async () => {
    const { agent } = await registerUser(h);
    const { activityId } = await createActivity(agent);

    const missing = await agent.post(`/api/activities/${activityId}/images`).expect(400);
    expect(missing.body).toMatchObject({ error: 'UPLOAD_REJECTED' });

    const rejected = await agent
      .post(`/api/activities/${activityId}/images`)
      .attach('file', Buffer.from('this is not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);
    expect(rejected.body).toMatchObject({
      error: 'UPLOAD_REJECTED',
      details: [{ field: 'file', issue: 'must be JPEG or PNG' }],
    });

    for (let i = 1; i <= 5; i += 1) {
      const ok = await agent
        .post(`/api/activities/${activityId}/images`)
        .attach('file', PNG, { filename: `photo-${i}.png`, contentType: 'image/png' })
        .expect(201);
      expect(ok.body.images).toHaveLength(i);
    }

    const overflow = await agent
      .post(`/api/activities/${activityId}/images`)
      .attach('file', PNG, { filename: 'photo-6.png', contentType: 'image/png' })
      .expect(400);
    expect(overflow.body).toMatchObject({
      error: 'UPLOAD_REJECTED',
      details: [{ field: 'file', limit: 5, used: 5 }],
    });
  });

  it('refuses to attach an image to another user’s activity (ITN-12)', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);
    const { activityId } = await createActivity(owner.agent);

    await other.agent
      .post(`/api/activities/${activityId}/images`)
      .attach('file', PNG, { filename: 'intruder.png', contentType: 'image/png' })
      .expect(404);
  });
  /* ----------------------------------------- review punch list (P8 #109) */

  /* -------------------------------------------------------------- ITN-25 */

  // Every room is sellable for the whole of 2026-2027; P6's occupancy rule then
  // comes only from `room_nights`, which these specs write directly.
  const STAY_WINDOW = { from: '2026-01-01', to: '2027-12-31' };

  const seedHotels = async () => {
    const nile = new Types.ObjectId();
    const ramses = new Types.ObjectId();
    const closed = new Types.ObjectId();
    const tokyo = new Types.ObjectId();
    const nileRoom = new Types.ObjectId();
    const ramsesRoom = new Types.ObjectId();

    const hotel = (id: Types.ObjectId, over: Record<string, unknown>) => ({
      _id: id,
      address: 'Main Street',
      cancellationTiers: [],
      policyVersion: 1,
      photos: [],
      ratingAvg: 0,
      ratingCount: 0,
      isActive: true,
      starClass: 3,
      ...over,
    });

    await h.connection.collection('hotels').insertMany([
      hotel(nile, {
        name: 'Nile View',
        cityId: 'cairo',
        countryCode: 'EG',
        timeZone: 'Africa/Cairo',
        starClass: 4,
        ratingAvg: 4.5,
        ratingCount: 12,
        photos: ['https://cdn.example/nile.png'],
      }),
      hotel(ramses, {
        name: 'Ramses Budget',
        cityId: 'cairo',
        countryCode: 'EG',
        timeZone: 'Africa/Cairo',
        starClass: 2,
        ratingAvg: 3.1,
        ratingCount: 4,
      }),
      hotel(closed, {
        name: 'Closed Hotel',
        cityId: 'cairo',
        countryCode: 'EG',
        timeZone: 'Africa/Cairo',
        isActive: false,
      }),
      hotel(tokyo, {
        name: 'Tokyo Inn',
        cityId: 'tokyo',
        countryCode: 'JP',
        timeZone: 'Asia/Tokyo',
        starClass: 5,
        ratingAvg: 4.8,
        ratingCount: 30,
      }),
    ]);

    const room = (id: Types.ObjectId, hotelId: Types.ObjectId, over: Record<string, unknown>) => ({
      _id: id,
      hotelId,
      isActive: true,
      availability: [STAY_WINDOW],
      blocked: [],
      everReserved: false,
      ...over,
    });

    await h.connection.collection('rooms').insertMany([
      room(nileRoom, nile, {
        roomNumber: '101',
        type: 'double',
        beds: 2,
        maxOccupancy: 2,
        pricePerNightMinor: 50000,
      }),
      room(ramsesRoom, ramses, {
        roomNumber: '1',
        type: 'single',
        beds: 1,
        maxOccupancy: 1,
        pricePerNightMinor: 30000,
      }),
      room(new Types.ObjectId(), tokyo, {
        roomNumber: 'A',
        type: 'family',
        beds: 3,
        maxOccupancy: 3,
        pricePerNightMinor: 80000,
      }),
      room(new Types.ObjectId(), tokyo, {
        roomNumber: 'B',
        type: 'twin',
        beds: 2,
        maxOccupancy: 2,
        pricePerNightMinor: 90000,
      }),
    ]);

    return { nile, ramses, closed, tokyo, ramsesRoom };
  };

  it('searches a group’s city for that group’s stay, cheapest first (ITN-25)', async () => {
    const { agent } = await registerUser(h);
    const seeded = await seedHotels();
    const created = await createItinerary(agent);
    const id = created.body._id;
    await addDays(agent, id, ['cairo', 'cairo', 'tokyo']);

    // Group 0 is the two Cairo days: check-in 12-01, check-out 12-03.
    const cairo = await agent.get(`/api/itineraries/${id}/hotels`).expect(200);
    const page = cairo.body as HotelPageView;
    expect(page).toMatchObject({
      groupIndex: 0,
      cityId: 'cairo',
      checkIn: '2027-12-01',
      checkOut: '2027-12-03',
    });
    expect(page.data.map((hotel) => hotel.name)).toEqual(['Ramses Budget', 'Nile View']);
    expect(page.data[0]).toMatchObject({ priceMinor: 30000, freeRoomCount: 1 });
    expect(page.meta).toMatchObject({ page: 1, total: 2 });
    // A deactivated hotel is hidden by P6's search, not by this lane.
    expect(page.data.some((hotel) => hotel.id === String(seeded.closed))).toBe(false);

    // Group 1 is the single Tokyo day; three guests need two rooms.
    const tokyo = await agent
      .get(`/api/itineraries/${id}/hotels?groupIndex=1&guests=3&rooms=2`)
      .expect(200);
    const tokyoPage = tokyo.body as HotelPageView;
    expect(tokyoPage).toMatchObject({
      groupIndex: 1,
      cityId: 'tokyo',
      checkIn: '2027-12-03',
      checkOut: '2027-12-04',
    });
    expect(tokyoPage.data.map((hotel) => hotel.name)).toEqual(['Tokyo Inn']);
    expect(tokyoPage.data[0]).toMatchObject({ priceMinor: 80000, freeRoomCount: 2 });
  });

  it('hides hotels whose rooms P6’s inventory marks occupied for the stay (ITN-25)', async () => {
    const { agent } = await registerUser(h);
    const seeded = await seedHotels();
    const created = await createItinerary(agent);
    const id = created.body._id;
    await addDays(agent, id, ['cairo']);

    // One booked night of Ramses' only room takes the hotel out of the results.
    await h.connection.collection('room_nights').insertOne({
      roomId: seeded.ramsesRoom,
      hotelId: seeded.ramses,
      date: '2027-12-01',
      bookingId: new Types.ObjectId(),
      state: 'booked',
    });

    const res = await agent.get(`/api/itineraries/${id}/hotels`).expect(200);
    const page = res.body as HotelPageView;
    expect(page.data.map((hotel) => hotel.name)).toEqual(['Nile View']);
    expect(page.meta.total).toBe(1);
  });

  it('rejects a group that does not exist and reads like the rest of the lane (ITN-25)', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);
    await seedHotels();
    const created = await createItinerary(owner.agent);
    const id = created.body._id;
    await addDays(owner.agent, id, ['cairo']);

    const outOfRange = await owner.agent
      .get(`/api/itineraries/${id}/hotels?groupIndex=3`)
      .expect(400);
    expect(outOfRange.body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'groupIndex' }],
    });

    const badGuests = await owner.agent
      .get(`/api/itineraries/${id}/hotels?guests=0`)
      .expect(400);
    expect(badGuests.body.error).toBe('VALIDATION_FAILED');

    // A city with no hotels is an empty page, not an error.
    const emptyCreated = await createItinerary(owner.agent, { countries: ['US'] });
    await addDays(owner.agent, emptyCreated.body._id, ['new_york']);
    const empty = await owner.agent
      .get(`/api/itineraries/${emptyCreated.body._id}/hotels`)
      .expect(200);
    expect((empty.body as HotelPageView).data).toEqual([]);
    expect((empty.body as HotelPageView).meta.total).toBe(0);

    // Owner-only until the itinerary is public, like every other P8 read.
    await other.agent.get(`/api/itineraries/${id}/hotels`).expect(403);
    await owner.agent.patch(`/api/itineraries/${id}`).send({ visibility: 'public' }).expect(200);
    await other.agent.get(`/api/itineraries/${id}/hotels`).expect(200);
  });
  it('counts each destination once when the ITN-26 union spans several pages', async () => {
    const { agent } = await registerUser(h);
    await seedFlights();
    const airline = await h.connection.collection('airlines').findOne({});
    const more = [];
    for (let i = 0; i < 11; i += 1) {
      for (const arrivalAirportId of ['NRT', 'HND']) {
        more.push({
          _id: new Types.ObjectId(),
          airlineId: airline!._id,
          flightNumber: `MS-${arrivalAirportId}-${i}`,
          departureAirportId: 'CAI',
          arrivalAirportId,
          departureUtc: new Date(Date.UTC(2027, 11, 1, 6, i)),
          arrivalUtc: new Date(Date.UTC(2027, 11, 1, 17, i)),
          durationMin: 660,
          status: 'scheduled',
          cabins: [
            {
              _id: new Types.ObjectId(),
              cabinClass: 'economy',
              capacity: 180,
              available: 40,
              held: 0,
              priceMinor: 42000,
              freeBags: 1,
              maxBagKg: 23,
            },
          ],
        });
      }
    }
    await h.connection.collection('flights').insertMany(more);

    const created = await createItinerary(agent, { countries: ['JP'] });
    await addDays(agent, created.body._id, ['tokyo']);
    const res = await agent
      .get(`/api/itineraries/${created.body._id}/flights?originAirportId=CAI&direction=one_way`)
      .expect(200);
    // 12 routes to NRT and 12 to HND: two pages each, but 24 flights in total,
    // not 48 (the old total was added once for every page of every route).
    expect((res.body as FlightPageView).meta).toEqual({
      page: 1,
      limit: 10,
      total: 24,
      totalPages: 3,
    });
  });

  it('clones a day-scoped transport cost onto the new day and drops it with the day', async () => {
    const author = await registerUser(h);
    const cloner = await registerUser(h);
    const created = await createItinerary(author.agent);
    const id = created.body._id;
    const withDay = await addDays(author.agent, id, ['cairo', 'luxor']);
    const firstDay = withDay.body.days[0]._id;

    await author.agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send({
        mode: 'train',
        fromCityId: 'cairo',
        toCityId: 'luxor',
        amountMinor: 2000,
        currency: 'USD',
        dayId: firstDay,
      })
      .expect(201);
    await author.agent
      .patch(`/api/itineraries/${id}`)
      .send({ visibility: 'public' })
      .expect(200);

    const clone = await cloner.agent.post(`/api/itineraries/${id}/clone`).expect(201);
    const cloneDay = clone.body.days[0]._id;
    expect(cloneDay).not.toBe(firstDay);
    expect(clone.body.transportCosts).toMatchObject([{ dayId: cloneDay, amountMinor: 2000 }]);

    const original = await author.agent.get(`/api/itineraries/${id}`).expect(200);
    expect(String(original.body.transportCosts[0].dayId)).toBe(firstDay);

    const deleted = await author.agent
      .delete(`/api/itineraries/${id}/days/${firstDay}`)
      .expect(200);
    expect(deleted.body.transportCosts).toEqual([]);
    expect(deleted.body.totals.grandTotalMinor).toBe(0);
  });

  it('rejects transport cities that are not in Cities.csv (ITN-16)', async () => {
    const { agent } = await registerUser(h);
    const created = await createItinerary(agent);
    const id = created.body._id;
    const withDay = await addDays(agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;
    const body = (fromCityId: string, toCityId: string) => ({
      mode: 'train',
      fromCityId,
      toCityId,
      amountMinor: 2000,
      currency: 'USD',
      dayId,
    });

    const badFrom = await agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send(body('atlantis', 'luxor'))
      .expect(400);
    expect(badFrom.body).toMatchObject({ error: 'VALIDATION_FAILED', details: [{ field: 'cityId' }] });

    const badTo = await agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send(body('cairo', 'atlantis'))
      .expect(400);
    expect(badTo.body.details).toEqual([
      { field: 'cityId', issue: '"atlantis" is not a city id from Cities.csv' },
    ]);

    const added = await agent
      .post(`/api/itineraries/${id}/transport-costs`)
      .send(body('cairo', 'luxor'))
      .expect(201);
    const transportId = added.body.transportCosts[0]._id;
    const badUpdate = await agent
      .patch(`/api/transport-costs/${transportId}`)
      .send({ fromCityId: 'atlantis' })
      .expect(400);
    expect(badUpdate.body.error).toBe('VALIDATION_FAILED');
  });


  /* -------------------------------------------------------------- ITN-27 */

  const seedConfirmedBookings = async (userId: string) => {
    const flightId = new Types.ObjectId();
    const hotelId = new Types.ObjectId();
    const pendingId = new Types.ObjectId();
    const foreignId = new Types.ObjectId();
    const base = { type: 'one_way', holdExpiresAt: new Date(), segments: [], passengerCounts: { adults: 1, children: 0, infants: 0 } };

    await h.connection.collection('flight_bookings').insertMany([
      { _id: flightId, userId: new Types.ObjectId(userId), totalMinor: 45000, status: 'confirmed', ...base },
      { _id: pendingId, userId: new Types.ObjectId(userId), totalMinor: 12000, status: 'pending_payment', ...base },
      { _id: foreignId, userId: new Types.ObjectId(), totalMinor: 99000, status: 'confirmed', ...base },
    ]);
    await h.connection.collection('hotel_bookings').insertOne({
      _id: hotelId,
      userId: new Types.ObjectId(userId),
      totalMinor: 60000,
      status: 'confirmed',
      checkIn: '2027-12-01',
      checkOut: '2027-12-02',
      holdExpiresAt: new Date(),
    });

    return { flightId, hotelId, pendingId, foreignId };
  };

  it('links confirmed flights and hotels to a day and feeds the budget (ITN-27)', async () => {
    const owner = await registerUser(h);
    const created = await createItinerary(owner.agent);
    const id = created.body._id;
    const withDay = await addDays(owner.agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;
    const { flightId, hotelId } = await seedConfirmedBookings(owner.id);

    const flight = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'flight', bookingId: String(flightId) })
      .expect(201);
    expect(flight.body.days[0].linkedBookings).toHaveLength(1);
    expect(flight.body.days[0].linkedBookings[0]).toMatchObject({
      bookingType: 'flight',
      bookingId: String(flightId),
      amountMinor: 45000,
      currency: 'USD',
    });

    const hotel = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'hotel', bookingId: String(hotelId) })
      .expect(201);
    expect(hotel.body.days[0].linkedBookings).toHaveLength(2);

    // Booked amounts are actual spend: 45,000 + 60,000 in the platform currency.
    const activities = hotel.body.totals.byCategory.find(
      (category: CategoryView) => category.category === 'activities',
    );
    expect(activities.actualMinor).toBe(105000);
    expect(hotel.body.totals.grandTotalMinor).toBe(105000);

    const summary = await owner.agent
      .get(`/api/itineraries/${id}/budget-summary`)
      .expect(200);
    expect(summary.body.grandTotalMinor).toBe(105000);
    expect(
      summary.body.byCategory.find((category: CategoryView) => category.category === 'activities')
        .actualMinor,
    ).toBe(105000);

    const unlinked = await owner.agent
      .delete(`/api/itineraries/${id}/bookings/${flightId}`)
      .expect(200);
    expect(unlinked.body.days[0].linkedBookings).toHaveLength(1);
    expect(unlinked.body.totals.grandTotalMinor).toBe(60000);

    await owner.agent.delete(`/api/itineraries/${id}/bookings/${flightId}`).expect(404);
  });

  it('refuses an unconfirmed, foreign or duplicate booking (ITN-27)', async () => {
    const owner = await registerUser(h);
    const other = await registerUser(h);
    const created = await createItinerary(owner.agent);
    const id = created.body._id;
    const withDay = await addDays(owner.agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id;
    const { hotelId, pendingId, foreignId } = await seedConfirmedBookings(owner.id);

    const pending = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'flight', bookingId: String(pendingId) })
      .expect(400);
    expect(pending.body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'bookingId' }],
    });

    await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'flight', bookingId: String(foreignId) })
      .expect(404);

    await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'hotel', bookingId: String(hotelId) })
      .expect(201);
    const duplicate = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'hotel', bookingId: String(hotelId) })
      .expect(400);
    expect(duplicate.body.details).toEqual([{ field: 'bookingId', issue: 'is already linked to this itinerary' }]);

    const unknownDay = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId: new Types.ObjectId().toHexString(), bookingType: 'hotel', bookingId: String(hotelId) })
      .expect(404);
    expect(unknownDay.body.error).toBe('NOT_FOUND');

    const badType = await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'car', bookingId: String(hotelId) })
      .expect(400);
    expect(badType.body.error).toBe('VALIDATION_FAILED');

    // Writing to someone else's itinerary is the same 404 as any other child route.
    await other.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'hotel', bookingId: String(hotelId) })
      .expect(404);
  });

  it('strips linkedBookings on public detail while exposing author and accepting completed bookings', async () => {
    const owner = await registerUser(h, { name: 'Route Planner' });
    const other = await registerUser(h);
    const created = await createItinerary(owner.agent, { title: 'Public Egypt Trip' });
    const id = created.body._id as string;
    const withDay = await addDays(owner.agent, id, ['cairo']);
    const dayId = withDay.body.days[0]._id as string;
    const completedFlightId = new Types.ObjectId();

    await h.connection.collection('flight_bookings').insertOne({
      _id: completedFlightId,
      userId: new Types.ObjectId(owner.id),
      totalMinor: 52000,
      status: 'completed',
      type: 'one_way',
      holdExpiresAt: new Date(),
      segments: [],
      passengerCounts: { adults: 1, children: 0, infants: 0 },
    });

    await owner.agent
      .post(`/api/itineraries/${id}/bookings`)
      .send({ dayId, bookingType: 'flight', bookingId: String(completedFlightId) })
      .expect(201);
    await owner.agent.patch(`/api/itineraries/${id}`).send({ visibility: 'public' }).expect(200);

    const publicView = await other.agent.get(`/api/itineraries/public/${id}`).expect(200);
    expect(publicView.body.author).toEqual({ id: owner.id, name: 'Route Planner' });
    expect(publicView.body.days[0].linkedBookings).toEqual([]);
  });
});

import { Connection, Types } from 'mongoose';

import { DEMO_ACCOUNTS, DEMO_ROLES } from '../../src/seed/demo-accounts';
import { runDemoSeed } from '../../src/seed/demo-seed';
import { createHarness, Harness } from './harness';

const DAY_MS = 86_400_000;

/** Every collection the seed owns; a second run must not change any of them. */
const SEEDED_COLLECTIONS = [
  'countries',
  'cities',
  'airports',
  'attractions',
  'exchange_rates',
  'airlines',
  'flights',
  'seats',
  'hotels',
  'rooms',
  'users',
  'itineraries',
  'posts',
  'comments',
  'likes',
  'flight_bookings',
  'hotel_bookings',
  'room_nights',
  'payments',
  'reviews',
  'favourites',
] as const;

interface DemoUserRow {
  _id: Types.ObjectId;
  email: string;
  role: string;
  status: string;
  providerType?: string;
  providerId?: Types.ObjectId;
  preferredCurrency: string;
  mustChangePassword: boolean;
  failedLoginAttempts: number;
  emailVerifiedAt?: Date;
  consentAcceptedAt: Date;
  passwordHash: string;
}

interface DemoFlightRow {
  _id: Types.ObjectId;
  flightNumber: string;
  status: string;
  departureUtc: Date;
  arrivalUtc: Date;
  durationMin: number;
  departureLocalDate?: string;
  cabins: Array<{ cabinClass: string; capacity: number; available: number; held: number }>;
}

interface DemoHotelRow {
  _id: Types.ObjectId;
  name: string;
  cityId: string;
  timeZone: string;
  starClass: number;
  photos: string[];
  checkInTime?: string;
  checkOutTime?: string;
  ratingAvg: number;
  ratingCount: number;
  isActive: boolean;
}

interface DemoItineraryRow {
  _id: Types.ObjectId;
  title: string;
  startDate: string;
  visibility: string;
  isHidden: boolean;
  days: Array<{ _id: Types.ObjectId }>;
  transportCosts: Array<{ dayId: Types.ObjectId }>;
}

interface DemoFlightBookingRow {
  reference: string;
  status: string;
  userId: Types.ObjectId;
  segments: Array<{ flightId: Types.ObjectId; departureUtc: Date }>;
  passengers: Array<{ seatNo?: string }>;
}

interface DemoHotelBookingRow {
  reference: string;
  status: string;
  userId: Types.ObjectId;
  hotelId: Types.ObjectId;
  checkIn: string;
  checkOut: string;
  completedAt?: Date;
}

describe('demo seed', () => {
  let harness: Harness;
  let connection: Connection;
  let firstCounts: Record<string, number> | undefined;

  beforeAll(async () => {
    harness = await createHarness();
    connection = harness.connection;
  }, 180_000);

  afterAll(async () => {
    await harness?.close();
  });

  const countAll = async (): Promise<Record<string, number>> => {
    const entries = await Promise.all(
      SEEDED_COLLECTIONS.map(
        async (name) => [name, await connection.collection(name).countDocuments()] as const,
      ),
    );
    return Object.fromEntries(entries);
  };

  it('seeds a complete, timeless catalog', async () => {
    const now = new Date();
    const summary = await runDemoSeed(connection, { platformCurrency: 'USD' });
    expect(summary.platformCurrency).toBe('USD');

    /* Reference data */
    expect(summary.counts.countries).toBeGreaterThanOrEqual(15);
    expect(summary.counts.cities).toBeGreaterThanOrEqual(25);
    expect(summary.counts.airports).toBeGreaterThanOrEqual(25);
    expect(summary.counts.attractions).toBeGreaterThan(0);

    const country = await connection
      .collection<{ _id: string; currency: string }>('countries')
      .findOne({ _id: 'EG' });
    expect(country?.currency).toBe('EGP');
    const luxor = await connection
      .collection<{ _id: string; countryCode: string }>('cities')
      .findOne({ _id: 'luxor' });
    expect(luxor?.countryCode).toBe('EG');
    const cairoAirport = await connection
      .collection<{ _id: string; timeZone: string }>('airports')
      .findOne({ _id: 'CAI' });
    expect(cairoAirport?.timeZone).toBe('Africa/Cairo');

    /* One FX snapshot for every seeded currency, against the platform currency */
    const fx = await connection
      .collection<{ date: string; base: string; rates: Record<string, number> }>('exchange_rates')
      .findOne({ base: 'USD' });
    expect(fx).not.toBeNull();
    expect(fx?.rates.USD).toBe(1);
    expect(fx?.rates.EGP).toBeGreaterThan(1);
    expect(fx?.rates.EUR).toBeLessThan(1);

    /* Four active airlines, all with a complete policy */
    const activeAirlines = await connection
      .collection<{ code: string; policyVersion: number; isActive: boolean; baggagePolicy?: unknown }>(
        'airlines',
      )
      .find({ isActive: true })
      .toArray();
    expect(activeAirlines.length).toBeGreaterThanOrEqual(4);
    expect(activeAirlines.map((airline) => airline.code)).toEqual(
      expect.arrayContaining(['MS', 'EK', 'BA', 'JL']),
    );
    for (const airline of activeAirlines) {
      expect(airline.baggagePolicy).toBeDefined();
      expect(airline.policyVersion).toBe(1);
    }

    /* Every flight is scheduled, in the future, with two or three cabins */
    const flights = await connection
      .collection<DemoFlightRow>('flights')
      .find({})
      .toArray();
    expect(flights.length).toBeGreaterThanOrEqual(60);
    for (const flight of flights) {
      expect(flight.status).toBe('scheduled');
      expect(flight.departureUtc.getTime()).toBeGreaterThan(now.getTime());
      expect(flight.arrivalUtc.getTime()).toBeGreaterThan(flight.departureUtc.getTime());
      expect(flight.durationMin).toBe(
        Math.round((flight.arrivalUtc.getTime() - flight.departureUtc.getTime()) / 60_000),
      );
      expect(flight.departureLocalDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(flight.cabins.length).toBeGreaterThanOrEqual(2);
      expect(flight.cabins.length).toBeLessThanOrEqual(3);
      for (const cabin of flight.cabins) {
        expect(cabin.held).toBe(0);
        expect(cabin.available).toBeLessThanOrEqual(cabin.capacity);
        expect(cabin.available).toBeGreaterThan(0);
      }
      expect(flight.cabins.some((cabin) => cabin.cabinClass === 'economy')).toBe(true);
      expect(flight.cabins.some((cabin) => cabin.cabinClass === 'business')).toBe(true);
    }
    const latestDeparture = Math.max(...flights.map((flight) => flight.departureUtc.getTime()));
    expect(latestDeparture).toBeGreaterThan(now.getTime() + 60 * DAY_MS);

    /* Hotels: active, complete policy, at least two photos each */
    const hotels = await connection.collection<DemoHotelRow>('hotels').find({}).toArray();
    expect(hotels.length).toBeGreaterThanOrEqual(25);
    for (const hotel of hotels) {
      expect(hotel.isActive).toBe(true);
      expect(hotel.photos.length).toBeGreaterThanOrEqual(2);
      for (const photo of hotel.photos) {
        expect(photo).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
      }
      expect(hotel.starClass).toBeGreaterThanOrEqual(3);
      expect(hotel.starClass).toBeLessThanOrEqual(5);
      expect(hotel.checkInTime).toBe('15:00');
      expect(hotel.checkOutTime).toBe('11:00');
      expect(hotel.timeZone).toBeTruthy();
    }
    expect(summary.counts.rooms).toBeGreaterThanOrEqual(50);

    const rooms = await connection
      .collection<{ availability: Array<{ from: string; to: string }>; everReserved: boolean }>('rooms')
      .find({ isActive: true })
      .toArray();
    expect(rooms.length).toBeGreaterThanOrEqual(50);
    for (const room of rooms) {
      expect(room.availability.length).toBeGreaterThan(0);
      expect(room.availability[0].from < room.availability[0].to).toBe(true);
    }

    /* The four demo accounts, active and bound to their providers */
    const users = connection.collection<DemoUserRow>('users');
    const accounts = new Map<string, DemoUserRow>();
    for (const role of DEMO_ROLES) {
      const account = await users.findOne({ email: DEMO_ACCOUNTS[role].email });
      expect(account).not.toBeNull();
      expect(account?.status).toBe('active');
      expect(account?.role).toBe(DEMO_ACCOUNTS[role].role);
      expect(account?.mustChangePassword).toBe(false);
      expect(account?.failedLoginAttempts).toBe(0);
      expect(account?.preferredCurrency).toBe('USD');
      expect(account?.emailVerifiedAt).toBeInstanceOf(Date);
      expect(account?.consentAcceptedAt).toBeInstanceOf(Date);
      expect(account?.passwordHash.length).toBeGreaterThan(20);
      accounts.set(role, account as DemoUserRow);
    }

    const egyptAir = await connection.collection('airlines').findOne({ code: 'MS' });
    const cairoHotel = await connection
      .collection<DemoHotelRow>('hotels')
      .findOne({ cityId: 'cairo' });
    const airlineModerator = accounts.get('airline_moderator');
    const hotelModerator = accounts.get('hotel_moderator');
    expect(airlineModerator?.providerType).toBe('airline');
    expect(String(airlineModerator?.providerId)).toBe(String(egyptAir?._id));
    expect(hotelModerator?.providerType).toBe('hotel');
    expect(String(hotelModerator?.providerId)).toBe(String(cairoHotel?._id));

    /* Six public plans inside +10d..+60d, with transport on a real day */
    const itineraries = await connection
      .collection<DemoItineraryRow>('itineraries')
      .find({ visibility: 'public', isHidden: false })
      .toArray();
    expect(itineraries).toHaveLength(6);
    for (const plan of itineraries) {
      expect(plan.days.length).toBeGreaterThanOrEqual(3);
      expect(plan.days.length).toBeLessThanOrEqual(5);
      const startMs = Date.parse(`${plan.startDate}T00:00:00Z`);
      expect(startMs).toBeGreaterThan(now.getTime() + 9 * DAY_MS);
      expect(startMs).toBeLessThan(now.getTime() + 61 * DAY_MS);

      const dayIds = new Set(plan.days.map((day) => String(day._id)));
      for (const leg of plan.transportCosts) {
        expect(dayIds.has(String(leg.dayId))).toBe(true);
      }
    }

    /* Eight published stories with matching counters */
    const posts = await connection
      .collection<{ title: string; likeCount: number; commentCount: number; score: number; body: string }>(
        'posts',
      )
      .find({ status: 'published', isHidden: false })
      .toArray();
    expect(posts).toHaveLength(8);
    for (const post of posts) {
      expect(post.body).toContain('<h2>');
      expect(post.body).toContain('<blockquote>');
      expect(post.body).toContain('<a href="https://');
      expect(post.score).toBe(post.likeCount + post.commentCount);
      const likes = await connection
        .collection('likes')
        .countDocuments({ postId: (post as unknown as { _id: Types.ObjectId })._id });
      const comments = await connection
        .collection('comments')
        .countDocuments({ postId: (post as unknown as { _id: Types.ObjectId })._id });
      expect(likes).toBe(post.likeCount);
      expect(comments).toBe(post.commentCount);
    }

    /* The traveller's upcoming flight, on a real future flight */
    const travelerId = accounts.get('traveler')?._id as Types.ObjectId;
    const flightBookings = connection.collection<DemoFlightBookingRow>('flight_bookings');
    const upcomingFlight = await flightBookings.findOne({ reference: 'FL-DEMO0001' });
    expect(upcomingFlight).not.toBeNull();
    expect(upcomingFlight?.status).toBe('confirmed');
    expect(String(upcomingFlight?.userId)).toBe(String(travelerId));
    const segment = upcomingFlight?.segments[0];
    expect(segment).toBeDefined();
    expect(segment!.departureUtc.getTime()).toBeGreaterThan(now.getTime());
    const bookedFlight = await connection
      .collection<DemoFlightRow>('flights')
      .findOne({ _id: segment!.flightId });
    expect(bookedFlight).not.toBeNull();
    expect(bookedFlight?.status).toBe('scheduled');

    /* One upcoming and one completed hotel stay, with nights and payments */
    const hotelBookings = connection.collection<DemoHotelBookingRow>('hotel_bookings');
    const upcomingStay = await hotelBookings.findOne({ reference: 'HT-DEMO0001' });
    expect(upcomingStay?.status).toBe('confirmed');
    expect(String(upcomingStay?.userId)).toBe(String(travelerId));
    expect(Date.parse(`${upcomingStay!.checkIn}T00:00:00Z`)).toBeGreaterThan(
      now.getTime() + 12 * DAY_MS,
    );
    const upcomingNights = await connection
      .collection('room_nights')
      .countDocuments({ bookingId: (upcomingStay as unknown as { _id: Types.ObjectId })._id });
    expect(upcomingNights).toBe(3);

    const completedStay = await hotelBookings.findOne({ reference: 'HT-DEMO0002' });
    expect(completedStay?.status).toBe('completed');
    expect(completedStay?.completedAt).toBeInstanceOf(Date);
    expect(completedStay!.completedAt!.getTime()).toBeLessThan(now.getTime());
    const completedNights = await connection
      .collection('room_nights')
      .countDocuments({ bookingId: (completedStay as unknown as { _id: Types.ObjectId })._id });
    expect(completedNights).toBe(3);

    const paidIntents = await connection
      .collection<{ stripePaymentIntentId: string; status: string; purpose: string }>('payments')
      .find({})
      .toArray();
    expect(paidIntents.map((payment) => payment.stripePaymentIntentId).sort()).toEqual([
      'pi_demo_fl_0001',
      'pi_demo_ht_0001',
      'pi_demo_ht_0002',
    ]);
    for (const payment of paidIntents) {
      expect(payment.status).toBe('succeeded');
      expect(payment.purpose).toBe('booking');
    }

    /* One review on the completed stay, with the hotel's rating recalculated */
    const reviews = await connection
      .collection<{ hotelId: Types.ObjectId; bookingId: Types.ObjectId; rating: number }>('reviews')
      .find({})
      .toArray();
    expect(reviews.length).toBeGreaterThanOrEqual(1);
    const reviewedHotel = await connection
      .collection<DemoHotelRow>('hotels')
      .findOne({ _id: reviews[0].hotelId });
    expect(reviewedHotel?.ratingCount).toBe(reviews.length);
    expect(reviewedHotel?.ratingAvg).toBe(5);

    /* Three hotel favourites */
    const favourites = await connection
      .collection('favourites')
      .countDocuments({ userId: travelerId, targetType: 'hotel' });
    expect(favourites).toBe(3);

    firstCounts = await countAll();
    expect(firstCounts.flights).toBeGreaterThanOrEqual(60);
    expect(firstCounts.posts).toBe(8);
    expect(firstCounts.itineraries).toBe(6);
  }, 180_000);

  it('is idempotent: a second run changes no collection count', async () => {
    expect(firstCounts).toBeDefined();

    const summary = await runDemoSeed(connection, { platformCurrency: 'USD' });
    const secondCounts = await countAll();

    expect(secondCounts).toEqual(firstCounts);
    expect(summary.counts.flights).toBe(firstCounts?.flights);
    expect(summary.counts.rooms).toBe(firstCounts?.rooms);
    expect(summary.counts.posts).toBe(firstCounts?.posts);
    expect(summary.counts.payments).toBe(firstCounts?.payments);
    expect(summary.counts.roomNights).toBe(firstCounts?.room_nights);
    expect(summary.staleFlightsRemoved).toBe(0);

    // The unique indexes the seed writes against are still satisfied.
    expect(await connection.collection('users').countDocuments()).toBe(4);
    expect(await connection.collection('flight_bookings').countDocuments()).toBe(1);
    expect(await connection.collection('hotel_bookings').countDocuments()).toBe(2);
    expect(await connection.collection('reviews').countDocuments()).toBe(1);
    expect(await connection.collection('favourites').countDocuments()).toBe(3);
  }, 180_000);
});

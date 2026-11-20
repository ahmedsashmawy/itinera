import { Logger } from '@nestjs/common';
import { Types } from 'mongoose';

import { seedHotelBookingsDemo } from '../../../src/hotel-bookings/seed/hotel-bookings.seed';
import { Harness, createHarness, newAgent, resetDatabase } from '../harness';

/** The lane's demo seed on top of a hotel shaped like P5's seeded "Nile View Hotel". */
describe('Hotel bookings demo seed', () => {
  let harness: Harness;
  const quiet = new Logger('test');
  quiet.log = () => undefined;
  quiet.warn = () => undefined;

  beforeAll(async () => {
    harness = await createHarness();
  });
  afterAll(async () => {
    await harness?.close();
  });

  async function p5DemoHotel(): Promise<Types.ObjectId> {
    const hotelId = new Types.ObjectId();
    await harness.connection.collection('hotels').insertOne({
      _id: hotelId,
      name: 'Nile View Hotel',
      address: '12 Corniche El Nil, Garden City',
      cityId: 'cairo',
      countryCode: 'EG',
      timeZone: 'Africa/Cairo',
      photos: [],
      starClass: 4,
      amenities: [],
      checkInTime: '14:00',
      checkOutTime: '12:00',
      isActive: true,
      ratingAvg: 0,
      ratingCount: 0,
      cancellationTiers: [{ daysBefore: 7, refundPercent: 50 }],
      policyVersion: 2,
    });
    const today = Date.now();
    const window = {
      from: new Date(today - 30 * 86_400_000).toISOString().slice(0, 10),
      to: new Date(today + 365 * 86_400_000).toISOString().slice(0, 10),
    };
    await harness.connection.collection('rooms').insertMany(
      ['101', '201'].map((roomNumber) => ({
        hotelId,
        roomNumber,
        type: 'Standard',
        beds: 1,
        maxOccupancy: 2,
        pricePerNightMinor: 8_000,
        isActive: true,
        availability: [window],
        blocked: [],
        everReserved: false,
      })),
    );
    return hotelId;
  }

  it('adds a Confirmed and a Completed booking with a review, and a second run adds nothing', async () => {
    await resetDatabase(harness.connection);
    const hotelId = await p5DemoHotel();

    await seedHotelBookingsDemo(harness.connection, quiet);
    await seedHotelBookingsDemo(harness.connection, quiet);

    const bookings = await harness.connection.collection('hotel_bookings').find().sort({ reference: 1 }).toArray();
    expect(bookings.map((b) => [b.reference, b.status])).toEqual([
      ['HB-DEM00001', 'confirmed'],
      ['HB-DEM00002', 'completed'],
    ]);
    expect(await harness.connection.collection('room_nights').countDocuments({ state: 'booked' })).toBe(4);
    expect(await harness.connection.collection('reviews').countDocuments()).toBe(1);
    expect(await harness.connection.collection('users').countDocuments({ email: 'hotel.guest@travel.local' })).toBe(1);

    const reviews = await newAgent(harness).get(`/api/hotels/${hotelId}/reviews`).expect(200);
    expect(reviews.body.meta).toMatchObject({ ratingAvg: 5, ratingCount: 1 });
    expect(reviews.body.data[0]).toMatchObject({ rating: 5, author: 'Nour Hassan' });
  });

  it('skips cleanly when P5\'s demo hotel has not been seeded', async () => {
    await resetDatabase(harness.connection);
    await seedHotelBookingsDemo(harness.connection, quiet);
    expect(await harness.connection.collection('hotel_bookings').countDocuments()).toBe(0);
  });
});

import { Logger } from '@nestjs/common';
import { Connection, Model, Schema, Types } from 'mongoose';

import { User, UserDocument, UserSchema } from '../../database/schemas/user.schema';
import {
  HOTEL_BOOKING_MODEL,
  HotelBookingModel,
  HotelBookingSchema,
} from '../../hotel-bookings/schemas/hotel-booking.schema';
import { Itinerary, ItinerarySchema } from '../schemas/itinerary.schema';

/** F38: the flagship public plan the home page and Explore point at. */
const FLAGSHIP_TITLE = 'Kyoto in five days';
/** QA traveller first; the seeded hotel guest keeps the demo working in a fresh DB. */
const OWNER_EMAILS = ['qa-traveller@travel.local', 'hotel.guest@travel.local'] as const;
/** P6's Confirmed demo reservation, linked through the ITN-27 bonus path. */
const CONFIRMED_REFERENCE = 'HB-DEM00001';
const DAY_MS = 86_400_000;

function model<T>(connection: Connection, name: string, schema: Schema): Model<T> {
  return (connection.models[name] ?? connection.model(name, schema)) as unknown as Model<T>;
}

/**
 * Idempotent: keyed by title, so a second seed run leaves the plan untouched.
 * Runs after P6's hotel-booking seed so a real Confirmed booking can be linked.
 * City ids come from Cities.csv — "kyoto" is not a reference city, so the plan
 * uses the official "tokyo" record and describes the Kyoto day trips in notes.
 */
export async function seedFlagshipItinerary(
  connection: Connection,
  platformCurrency = 'USD',
  logger = new Logger('ItinerariesSeed'),
): Promise<void> {
  const itineraries = model<Itinerary>(connection, Itinerary.name, ItinerarySchema);
  const users = model<UserDocument>(connection, User.name, UserSchema);
  const bookings = model<HotelBookingModel>(connection, HOTEL_BOOKING_MODEL, HotelBookingSchema);

  if (await itineraries.exists({ title: FLAGSHIP_TITLE })) {
    logger.log(`Itinerary "${FLAGSHIP_TITLE}" already exists; left unchanged.`);
    return;
  }

  let ownerId: Types.ObjectId | null = null;
  for (const email of OWNER_EMAILS) {
    const found = await users.findOne({ email }).lean<{ _id: Types.ObjectId }>().exec();
    if (found) {
      ownerId = found._id;
      break;
    }
  }
  if (!ownerId) {
    logger.warn('No demo owner account found; skipped the flagship itinerary.');
    return;
  }

  const confirmed = await bookings
    .findOne({ reference: CONFIRMED_REFERENCE, status: 'confirmed' })
    .lean<{ _id: Types.ObjectId; totalMinor: number }>()
    .exec();
  if (!confirmed) {
    logger.warn(`Confirmed booking ${CONFIRMED_REFERENCE} is missing; linked booking omitted.`);
  }

  const startDate = new Date(Date.now() + 30 * DAY_MS).toISOString().slice(0, 10);
  const notes = [
    'Tokyo base; first temple morning and a slow evening in the old capital.',
    'Day trip to Kyoto by shinkansen — Senso-ji in the morning, Gion after dark.',
    'Fushimi Inari at opening time, then the Arashiyama bamboo grove.',
    'Kiyomizu-dera and a tea house on Ninenzaka.',
    'Market breakfast and the train back to Tokyo.',
  ];
  const activities = [
    [
      { name: 'Senso-ji Temple', time: '09:30', costMinor: 1_000, currency: 'JPY' },
      { name: 'Nakameguro walk', time: '16:00', costMinor: 1_200, currency: 'JPY' },
    ],
    [
      { name: 'Kyoto day trip by shinkansen', time: '07:45', costMinor: 14_000, currency: 'JPY' },
      { name: 'Gion evening walk', time: '18:30', costMinor: 0, currency: 'JPY' },
    ],
    [
      { name: 'Fushimi Inari Taisha', time: '08:00', costMinor: 800, currency: 'JPY' },
      { name: 'Arashiyama bamboo grove', time: '14:00', costMinor: 500, currency: 'JPY' },
    ],
    [
      { name: 'Kiyomizu-dera', time: '09:00', costMinor: 600, currency: 'JPY' },
      { name: 'Tea house on Ninenzaka', time: '15:00', costMinor: 2_000, currency: 'JPY' },
    ],
    [
      { name: 'Tsukiji outer market', time: '08:30', costMinor: 2_500, currency: 'JPY' },
    ],
  ];

  const days = notes.map((note, index) => ({
    order: index + 1,
    cityId: 'tokyo',
    notes: note,
    activities: activities[index],
    budgets:
      index === 0
        ? [
            { category: 'food', amountMinor: 15_000, currency: 'JPY' },
            { category: 'accommodation', amountMinor: 40_000, currency: 'JPY' },
          ]
        : [],
    linkedBookings:
      index === 0 && confirmed
        ? [
            {
              bookingType: 'hotel',
              bookingId: confirmed._id,
              amountMinor: confirmed.totalMinor,
              currency: platformCurrency,
            },
          ]
        : [],
  }));

  await itineraries.create({
    userId: ownerId,
    title: FLAGSHIP_TITLE,
    countries: ['JP'],
    startDate,
    visibility: 'public',
    version: 1,
    days,
    transportCosts: [],
    isHidden: false,
  });
  logger.log(`Itinerary "${FLAGSHIP_TITLE}": 5 days, 2 budget entries, public.`);
}

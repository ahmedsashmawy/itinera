/**
 * Timeless, idempotent demo dataset — `npm run seed:demo`.
 *
 * Every date is derived from `now` (default: the moment the seed runs), so the
 * demo never rots: flights stay in the future, the hotel window keeps sliding,
 * and the traveller always has one upcoming and one completed stay.
 *
 * Idempotency (PLAN.md section 3): every row is upserted on a stable natural key
 * (or a deterministic `_id`), so a second run changes no document count and
 * never trips a unique index. The one exception is `exchange_rates`, which is a
 * per-day snapshot by design and gains one row on a new day.
 */
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { hash as hashPassword } from '@node-rs/argon2';
import { createHash, randomBytes } from 'crypto';
import { Connection, FilterQuery, Model, Schema, Types, UpdateQuery } from 'mongoose';

import { TimezoneService } from '../common/timezone/timezone.service';
import { DEFAULT_PLATFORM_CURRENCY, platformCurrency, validateEnv } from '../config/env';
import { mongooseOptions } from '../database/mongoose.config';
import { ExchangeRate, ExchangeRateSchema } from '../database/schemas/exchange-rate.schema';
import {
  Airline,
  AirlineSchema,
  BaggagePolicy,
  CabinClass,
  CancellationTier,
  Flight,
  FlightSchema,
  Seat,
  SeatSchema,
} from '../database/schemas/flight-catalog.schema';
import { HotelSchema, Room, RoomSchema } from '../database/schemas/hotel-catalog.schema';
import { Payment, PaymentSchema } from '../database/schemas/payment.schema';
import { Comment, CommentSchema, Like, LikeSchema, Post, PostSchema } from '../database/schemas/post.schema';
import {
  Airport,
  AirportSchema,
  Attraction,
  AttractionSchema,
  City,
  CitySchema,
  Country,
  CountrySchema,
} from '../database/schemas/reference.schemas';
import { ProviderType, User, UserSchema } from '../database/schemas/user.schema';
import { HotelRecord } from '../hotel-bookings/hotel-fields';
import { expandNights } from '../hotel-bookings/inventory/nights';
import { recalculateHotelRating } from '../hotel-bookings/reviews/reviews.service';
import {
  HotelBookingModel,
  HotelBookingSchema,
} from '../hotel-bookings/schemas/hotel-booking.schema';
import { ReviewModel, ReviewSchema } from '../hotel-bookings/schemas/review.schema';
import { RoomNightModel, RoomNightSchema } from '../hotel-bookings/schemas/room-night.schema';
import { BudgetCategory } from '../itineraries/itinerary.enums';
import { Itinerary, ItinerarySchema } from '../itineraries/schemas/itinerary.schema';
import { Favourite, FavouriteSchema } from '../modules/favourites/schemas/favourite.schema';
import {
  FlightBookingModel,
  FlightBookingSchema,
} from '../modules/flights/schemas/flight-booking.schema';
import { DEMO_ACCOUNTS, DEMO_ROLES, DemoAccountSpec, DemoRole } from './demo-accounts';

const DAY_MS = 86_400_000;

/* ------------------------------------------------------------------ */
/* Reference data                                                      */
/* ------------------------------------------------------------------ */

/** The eight countries `Countries.csv` already seeds, plus seventeen more. */
const DEMO_COUNTRIES: Country[] = [
  { _id: 'EG', name: 'Egypt', currency: 'EGP' },
  { _id: 'AE', name: 'United Arab Emirates', currency: 'AED' },
  { _id: 'GB', name: 'United Kingdom', currency: 'GBP' },
  { _id: 'US', name: 'United States', currency: 'USD' },
  { _id: 'FR', name: 'France', currency: 'EUR' },
  { _id: 'DE', name: 'Germany', currency: 'EUR' },
  { _id: 'JP', name: 'Japan', currency: 'JPY' },
  { _id: 'SA', name: 'Saudi Arabia', currency: 'SAR' },
  { _id: 'TR', name: 'Turkey', currency: 'TRY' },
  { _id: 'QA', name: 'Qatar', currency: 'QAR' },
  { _id: 'SG', name: 'Singapore', currency: 'SGD' },
  { _id: 'TH', name: 'Thailand', currency: 'THB' },
  { _id: 'AU', name: 'Australia', currency: 'AUD' },
  { _id: 'ES', name: 'Spain', currency: 'EUR' },
  { _id: 'IT', name: 'Italy', currency: 'EUR' },
  { _id: 'NL', name: 'Netherlands', currency: 'EUR' },
  { _id: 'CH', name: 'Switzerland', currency: 'CHF' },
  { _id: 'GR', name: 'Greece', currency: 'EUR' },
  { _id: 'MA', name: 'Morocco', currency: 'MAD' },
  { _id: 'ZA', name: 'South Africa', currency: 'ZAR' },
  { _id: 'CA', name: 'Canada', currency: 'CAD' },
  { _id: 'KR', name: 'South Korea', currency: 'KRW' },
  { _id: 'PT', name: 'Portugal', currency: 'EUR' },
  { _id: 'AT', name: 'Austria', currency: 'EUR' },
  { _id: 'CZ', name: 'Czechia', currency: 'CZK' },
];

/** The nine `Cities.csv` keys (`luxor` stays lowercase) plus twenty more. */
const DEMO_CITIES: City[] = [
  { _id: 'cairo', name: 'Cairo', countryCode: 'EG' },
  { _id: 'dubai', name: 'Dubai', countryCode: 'AE' },
  { _id: 'london', name: 'London', countryCode: 'GB' },
  { _id: 'new_york', name: 'New York', countryCode: 'US' },
  { _id: 'paris', name: 'Paris', countryCode: 'FR' },
  { _id: 'tokyo', name: 'Tokyo', countryCode: 'JP' },
  { _id: 'riyadh', name: 'Riyadh', countryCode: 'SA' },
  { _id: 'frankfurt', name: 'Frankfurt', countryCode: 'DE' },
  { _id: 'luxor', name: 'Luxor', countryCode: 'EG' },
  { _id: 'istanbul', name: 'Istanbul', countryCode: 'TR' },
  { _id: 'doha', name: 'Doha', countryCode: 'QA' },
  { _id: 'singapore', name: 'Singapore', countryCode: 'SG' },
  { _id: 'bangkok', name: 'Bangkok', countryCode: 'TH' },
  { _id: 'sydney', name: 'Sydney', countryCode: 'AU' },
  { _id: 'barcelona', name: 'Barcelona', countryCode: 'ES' },
  { _id: 'rome', name: 'Rome', countryCode: 'IT' },
  { _id: 'amsterdam', name: 'Amsterdam', countryCode: 'NL' },
  { _id: 'zurich', name: 'Zurich', countryCode: 'CH' },
  { _id: 'athens', name: 'Athens', countryCode: 'GR' },
  { _id: 'marrakesh', name: 'Marrakesh', countryCode: 'MA' },
  { _id: 'cape_town', name: 'Cape Town', countryCode: 'ZA' },
  { _id: 'toronto', name: 'Toronto', countryCode: 'CA' },
  { _id: 'los_angeles', name: 'Los Angeles', countryCode: 'US' },
  { _id: 'san_francisco', name: 'San Francisco', countryCode: 'US' },
  { _id: 'seoul', name: 'Seoul', countryCode: 'KR' },
  { _id: 'osaka', name: 'Osaka', countryCode: 'JP' },
  { _id: 'lisbon', name: 'Lisbon', countryCode: 'PT' },
  { _id: 'vienna', name: 'Vienna', countryCode: 'AT' },
  { _id: 'prague', name: 'Prague', countryCode: 'CZ' },
];

/** The nine `Airports.csv` keys plus twenty more, each with its real IANA zone. */
const DEMO_AIRPORTS: Airport[] = [
  { _id: 'CAI', name: 'Cairo International Airport', cityId: 'cairo', countryCode: 'EG', timeZone: 'Africa/Cairo' },
  { _id: 'DXB', name: 'Dubai International Airport', cityId: 'dubai', countryCode: 'AE', timeZone: 'Asia/Dubai' },
  { _id: 'LHR', name: 'Heathrow Airport', cityId: 'london', countryCode: 'GB', timeZone: 'Europe/London' },
  { _id: 'JFK', name: 'John F. Kennedy International Airport', cityId: 'new_york', countryCode: 'US', timeZone: 'America/New_York' },
  { _id: 'CDG', name: 'Charles de Gaulle Airport', cityId: 'paris', countryCode: 'FR', timeZone: 'Europe/Paris' },
  { _id: 'HND', name: 'Haneda Airport', cityId: 'tokyo', countryCode: 'JP', timeZone: 'Asia/Tokyo' },
  { _id: 'RUH', name: 'King Khalid International Airport', cityId: 'riyadh', countryCode: 'SA', timeZone: 'Asia/Riyadh' },
  { _id: 'FRA', name: 'Frankfurt Airport', cityId: 'frankfurt', countryCode: 'DE', timeZone: 'Europe/Berlin' },
  { _id: 'LXR', name: 'Luxor Airport', cityId: 'luxor', countryCode: 'EG', timeZone: 'Africa/Cairo' },
  { _id: 'IST', name: 'Istanbul Airport', cityId: 'istanbul', countryCode: 'TR', timeZone: 'Europe/Istanbul' },
  { _id: 'DOH', name: 'Hamad International Airport', cityId: 'doha', countryCode: 'QA', timeZone: 'Asia/Qatar' },
  { _id: 'SIN', name: 'Singapore Changi Airport', cityId: 'singapore', countryCode: 'SG', timeZone: 'Asia/Singapore' },
  { _id: 'BKK', name: 'Suvarnabhumi Airport', cityId: 'bangkok', countryCode: 'TH', timeZone: 'Asia/Bangkok' },
  { _id: 'SYD', name: 'Sydney Kingsford Smith Airport', cityId: 'sydney', countryCode: 'AU', timeZone: 'Australia/Sydney' },
  { _id: 'BCN', name: 'Josep Tarradellas Barcelona-El Prat Airport', cityId: 'barcelona', countryCode: 'ES', timeZone: 'Europe/Madrid' },
  { _id: 'FCO', name: 'Leonardo da Vinci-Fiumicino Airport', cityId: 'rome', countryCode: 'IT', timeZone: 'Europe/Rome' },
  { _id: 'AMS', name: 'Amsterdam Airport Schiphol', cityId: 'amsterdam', countryCode: 'NL', timeZone: 'Europe/Amsterdam' },
  { _id: 'ZRH', name: 'Zurich Airport', cityId: 'zurich', countryCode: 'CH', timeZone: 'Europe/Zurich' },
  { _id: 'ATH', name: 'Athens International Airport', cityId: 'athens', countryCode: 'GR', timeZone: 'Europe/Athens' },
  { _id: 'RAK', name: 'Marrakesh Menara Airport', cityId: 'marrakesh', countryCode: 'MA', timeZone: 'Africa/Casablanca' },
  { _id: 'CPT', name: 'Cape Town International Airport', cityId: 'cape_town', countryCode: 'ZA', timeZone: 'Africa/Johannesburg' },
  { _id: 'YYZ', name: 'Toronto Pearson International Airport', cityId: 'toronto', countryCode: 'CA', timeZone: 'America/Toronto' },
  { _id: 'LAX', name: 'Los Angeles International Airport', cityId: 'los_angeles', countryCode: 'US', timeZone: 'America/Los_Angeles' },
  { _id: 'SFO', name: 'San Francisco International Airport', cityId: 'san_francisco', countryCode: 'US', timeZone: 'America/Los_Angeles' },
  { _id: 'ICN', name: 'Incheon International Airport', cityId: 'seoul', countryCode: 'KR', timeZone: 'Asia/Seoul' },
  { _id: 'KIX', name: 'Kansai International Airport', cityId: 'osaka', countryCode: 'JP', timeZone: 'Asia/Tokyo' },
  { _id: 'LIS', name: 'Humberto Delgado Airport', cityId: 'lisbon', countryCode: 'PT', timeZone: 'Europe/Lisbon' },
  { _id: 'VIE', name: 'Vienna International Airport', cityId: 'vienna', countryCode: 'AT', timeZone: 'Europe/Vienna' },
  { _id: 'PRG', name: 'Vaclav Havel Airport Prague', cityId: 'prague', countryCode: 'CZ', timeZone: 'Europe/Prague' },
];

/** Attraction ids never collide with `Attractions.csv`'s `att-N` keys. */
const DEMO_ATTRACTIONS: Attraction[] = [
  { _id: 'att-cairo-1', name: 'Khan el-Khalili Bazaar', cityId: 'cairo' },
  { _id: 'att-cairo-2', name: 'Egyptian Museum', cityId: 'cairo' },
  { _id: 'att-dubai-1', name: 'Dubai Marina Walk', cityId: 'dubai' },
  { _id: 'att-dubai-2', name: 'Al Fahidi Historical District', cityId: 'dubai' },
  { _id: 'att-london-1', name: 'Tower of London', cityId: 'london' },
  { _id: 'att-london-2', name: 'Borough Market', cityId: 'london' },
  { _id: 'att-new_york-1', name: 'Metropolitan Museum of Art', cityId: 'new_york' },
  { _id: 'att-new_york-2', name: 'The High Line', cityId: 'new_york' },
  { _id: 'att-paris-1', name: 'Musee d Orsay', cityId: 'paris' },
  { _id: 'att-paris-2', name: 'Montmartre', cityId: 'paris' },
  { _id: 'att-tokyo-1', name: 'Meiji Jingu', cityId: 'tokyo' },
  { _id: 'att-tokyo-2', name: 'Tsukiji Outer Market', cityId: 'tokyo' },
  { _id: 'att-riyadh-1', name: 'Masmak Fortress', cityId: 'riyadh' },
  { _id: 'att-riyadh-2', name: 'Diriyah', cityId: 'riyadh' },
  { _id: 'att-frankfurt-1', name: 'Main Tower', cityId: 'frankfurt' },
  { _id: 'att-frankfurt-2', name: 'Palmengarten', cityId: 'frankfurt' },
  { _id: 'att-luxor-1', name: 'Karnak Temple', cityId: 'luxor' },
  { _id: 'att-luxor-2', name: 'Valley of the Kings', cityId: 'luxor' },
  { _id: 'att-istanbul-1', name: 'Hagia Sophia', cityId: 'istanbul' },
  { _id: 'att-istanbul-2', name: 'Grand Bazaar', cityId: 'istanbul' },
  { _id: 'att-doha-1', name: 'Museum of Islamic Art', cityId: 'doha' },
  { _id: 'att-doha-2', name: 'Souq Waqif', cityId: 'doha' },
  { _id: 'att-singapore-1', name: 'Gardens by the Bay', cityId: 'singapore' },
  { _id: 'att-singapore-2', name: 'Marina Bay Sands SkyPark', cityId: 'singapore' },
  { _id: 'att-bangkok-1', name: 'Grand Palace', cityId: 'bangkok' },
  { _id: 'att-bangkok-2', name: 'Wat Arun', cityId: 'bangkok' },
  { _id: 'att-sydney-1', name: 'Sydney Opera House', cityId: 'sydney' },
  { _id: 'att-sydney-2', name: 'Bondi Beach', cityId: 'sydney' },
  { _id: 'att-barcelona-1', name: 'Sagrada Familia', cityId: 'barcelona' },
  { _id: 'att-barcelona-2', name: 'Park Guell', cityId: 'barcelona' },
  { _id: 'att-rome-1', name: 'Colosseum', cityId: 'rome' },
  { _id: 'att-rome-2', name: 'Trevi Fountain', cityId: 'rome' },
  { _id: 'att-amsterdam-1', name: 'Rijksmuseum', cityId: 'amsterdam' },
  { _id: 'att-amsterdam-2', name: 'Jordaan Canals', cityId: 'amsterdam' },
  { _id: 'att-zurich-1', name: 'Lake Zurich Promenade', cityId: 'zurich' },
  { _id: 'att-zurich-2', name: 'Zurich Old Town', cityId: 'zurich' },
  { _id: 'att-athens-1', name: 'Acropolis of Athens', cityId: 'athens' },
  { _id: 'att-athens-2', name: 'Plaka', cityId: 'athens' },
  { _id: 'att-marrakesh-1', name: 'Jemaa el-Fnaa', cityId: 'marrakesh' },
  { _id: 'att-marrakesh-2', name: 'Majorelle Garden', cityId: 'marrakesh' },
  { _id: 'att-cape_town-1', name: 'Table Mountain', cityId: 'cape_town' },
  { _id: 'att-cape_town-2', name: 'V&A Waterfront', cityId: 'cape_town' },
  { _id: 'att-toronto-1', name: 'CN Tower', cityId: 'toronto' },
  { _id: 'att-toronto-2', name: 'Royal Ontario Museum', cityId: 'toronto' },
  { _id: 'att-los_angeles-1', name: 'Griffith Observatory', cityId: 'los_angeles' },
  { _id: 'att-los_angeles-2', name: 'Santa Monica Pier', cityId: 'los_angeles' },
  { _id: 'att-san_francisco-1', name: 'Golden Gate Bridge', cityId: 'san_francisco' },
  { _id: 'att-san_francisco-2', name: 'Alcatraz Island', cityId: 'san_francisco' },
  { _id: 'att-seoul-1', name: 'Gyeongbokgung Palace', cityId: 'seoul' },
  { _id: 'att-seoul-2', name: 'Bukchon Hanok Village', cityId: 'seoul' },
  { _id: 'att-osaka-1', name: 'Osaka Castle', cityId: 'osaka' },
  { _id: 'att-osaka-2', name: 'Dotonbori', cityId: 'osaka' },
  { _id: 'att-lisbon-1', name: 'Belem Tower', cityId: 'lisbon' },
  { _id: 'att-lisbon-2', name: 'Alfama', cityId: 'lisbon' },
  { _id: 'att-vienna-1', name: 'Schonbrunn Palace', cityId: 'vienna' },
  { _id: 'att-vienna-2', name: 'Naschmarkt', cityId: 'vienna' },
  { _id: 'att-prague-1', name: 'Charles Bridge', cityId: 'prague' },
  { _id: 'att-prague-2', name: 'Prague Castle', cityId: 'prague' },
];

/**
 * Units of each currency per one US dollar, only used to derive a consistent
 * cross-rate snapshot for `platformCurrency`. Static on purpose: the seed must
 * not call an FX provider.
 */
const UNITS_PER_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  EGP: 48.6,
  AED: 3.6725,
  SAR: 3.75,
  JPY: 151.4,
  TRY: 34.2,
  QAR: 3.64,
  SGD: 1.34,
  THB: 35.8,
  AUD: 1.52,
  CHF: 0.88,
  MAD: 9.85,
  ZAR: 18.2,
  CAD: 1.37,
  KRW: 1345,
  CZK: 23.2,
};

/* ------------------------------------------------------------------ */
/* Flight catalog                                                      */
/* ------------------------------------------------------------------ */

interface RouteSpec {
  from: string;
  to: string;
  departLocal: string;
  durationMin: number;
}

interface AirlineSpec {
  code: string;
  name: string;
  baggage: BaggagePolicy;
  cancellationTiers: CancellationTier[];
  routes: RouteSpec[];
}

const DEMO_AIRLINES: AirlineSpec[] = [
  {
    code: 'MS',
    name: 'EgyptAir',
    baggage: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
    cancellationTiers: [
      { daysBefore: 14, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 75 },
      { daysBefore: 2, refundPercent: 25 },
    ],
    routes: [
      { from: 'CAI', to: 'JFK', departLocal: '10:00', durationMin: 720 },
      { from: 'CAI', to: 'LHR', departLocal: '08:30', durationMin: 300 },
      { from: 'CAI', to: 'DXB', departLocal: '13:15', durationMin: 210 },
      { from: 'CAI', to: 'FCO', departLocal: '07:45', durationMin: 195 },
    ],
  },
  {
    code: 'EK',
    name: 'Emirates',
    baggage: { freeBags: 2, maxBagKg: 30, extraBagPriceMinor: 4000, maxExtraBags: 3 },
    cancellationTiers: [
      { daysBefore: 21, refundPercent: 100 },
      { daysBefore: 10, refundPercent: 60 },
      { daysBefore: 3, refundPercent: 20 },
    ],
    routes: [
      { from: 'DXB', to: 'LHR', departLocal: '09:20', durationMin: 465 },
      { from: 'DXB', to: 'SIN', departLocal: '21:10', durationMin: 450 },
      { from: 'DXB', to: 'JFK', departLocal: '02:30', durationMin: 840 },
      { from: 'DXB', to: 'SYD', departLocal: '10:40', durationMin: 855 },
    ],
  },
  {
    code: 'BA',
    name: 'British Airways',
    baggage: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 3000, maxExtraBags: 2 },
    cancellationTiers: [
      { daysBefore: 14, refundPercent: 90 },
      { daysBefore: 5, refundPercent: 50 },
      { daysBefore: 1, refundPercent: 0 },
    ],
    routes: [
      { from: 'LHR', to: 'JFK', departLocal: '11:00', durationMin: 480 },
      { from: 'LHR', to: 'HND', departLocal: '09:30', durationMin: 855 },
      { from: 'LHR', to: 'BCN', departLocal: '07:20', durationMin: 135 },
      { from: 'LHR', to: 'CPT', departLocal: '19:45', durationMin: 690 },
    ],
  },
  {
    code: 'JL',
    name: 'Japan Airlines',
    baggage: { freeBags: 2, maxBagKg: 23, extraBagPriceMinor: 3500, maxExtraBags: 2 },
    cancellationTiers: [
      { daysBefore: 30, refundPercent: 100 },
      { daysBefore: 14, refundPercent: 70 },
      { daysBefore: 2, refundPercent: 10 },
    ],
    routes: [
      { from: 'HND', to: 'CDG', departLocal: '10:25', durationMin: 870 },
      { from: 'HND', to: 'ICN', departLocal: '08:15', durationMin: 145 },
      { from: 'HND', to: 'BKK', departLocal: '18:00', durationMin: 400 },
      { from: 'HND', to: 'SFO', departLocal: '16:30', durationMin: 570 },
    ],
  },
];

/** Sixteen departures per airline, spread from +2d to +90d. */
const FLIGHT_DAY_OFFSETS = [2, 5, 8, 12, 14, 18, 22, 27, 33, 39, 46, 54, 62, 70, 80, 90];

/** `MS9005` (index 4 -> +14d, CAI -> JFK) carries the demo traveller's booking. */
const DEMO_FLIGHT_BOOKING_NUMBER = 'MS9005';

interface DemoFlight {
  airlineCode: string;
  flightNumber: string;
  from: string;
  to: string;
  daysAhead: number;
  departLocal: string;
  durationMin: number;
}

const DEMO_FLIGHTS: DemoFlight[] = DEMO_AIRLINES.flatMap((airline) =>
  FLIGHT_DAY_OFFSETS.map((daysAhead, index) => {
    const route = airline.routes[index % airline.routes.length];
    return {
      airlineCode: airline.code,
      flightNumber: `${airline.code}${9001 + index}`,
      from: route.from,
      to: route.to,
      daysAhead,
      departLocal: route.departLocal,
      durationMin: route.durationMin,
    };
  }),
);

/** Deterministic ids keep cabins and seats stable across runs and dates. */
function objectIdFrom(key: string): Types.ObjectId {
  return new Types.ObjectId(createHash('sha1').update(key).digest('hex').slice(0, 24));
}

function flightIdFor(flightNumber: string): Types.ObjectId {
  return objectIdFrom(`demo-flight:${flightNumber}`);
}

function cabinIdFor(flightNumber: string, cabinClass: CabinClass): Types.ObjectId {
  return objectIdFrom(`demo-cabin:${flightNumber}:${cabinClass}`);
}

function cabinsFor(flight: DemoFlight, index: number): Array<Record<string, unknown>> {
  const economyCapacity = 168 + (index % 3) * 12;
  const basePrice = Math.round(15_000 + flight.durationMin * 42);
  const cabins: Array<{ cabinClass: CabinClass; capacity: number; sold: number; priceMinor: number; freeBags: number; maxBagKg: number }> = [
    { cabinClass: 'economy', capacity: economyCapacity, sold: 6 + (index % 7), priceMinor: basePrice, freeBags: 1, maxBagKg: 23 },
    { cabinClass: 'business', capacity: 22, sold: 3 + (index % 5), priceMinor: Math.round(basePrice * 3), freeBags: 2, maxBagKg: 32 },
  ];
  if (flight.durationMin >= 400) {
    cabins.push({
      cabinClass: 'first',
      capacity: 8,
      sold: 1 + (index % 2),
      priceMinor: Math.round(basePrice * 5.5),
      freeBags: 3,
      maxBagKg: 32,
    });
  }
  return cabins.map((cabin) => ({
    _id: cabinIdFor(flight.flightNumber, cabin.cabinClass),
    cabinClass: cabin.cabinClass,
    capacity: cabin.capacity,
    available: cabin.capacity - cabin.sold,
    held: 0,
    priceMinor: cabin.priceMinor,
    freeBags: cabin.freeBags,
    maxBagKg: cabin.maxBagKg,
  }));
}

/* ------------------------------------------------------------------ */
/* Hotel catalog                                                       */
/* ------------------------------------------------------------------ */

interface HotelSpec {
  cityId: string;
  name: string;
  address: string;
  starClass: number;
  nightlyMinor: number;
  amenities: string[];
  description: string;
}

const DEMO_HOTELS: HotelSpec[] = [
  { cityId: 'cairo', name: 'Nile Pearl Grand', address: '18 Corniche El Nil, Garden City', starClass: 5, nightlyMinor: 11_500, amenities: ['Wi-Fi', 'Pool', 'Spa', 'Breakfast', 'Airport shuttle'], description: 'River-facing rooms a short walk from Tahrir Square, with a rooftop pool and a quiet library floor.' },
  { cityId: 'dubai', name: 'Marina Skyline Suites', address: 'Marina Walk, Tower 4, Dubai Marina', starClass: 5, nightlyMinor: 21_000, amenities: ['Wi-Fi', 'Pool', 'Gym', 'Breakfast', 'Parking'], description: 'Floor-to-ceiling windows over the marina, a lap pool on the 31st floor and a late-night cafe.' },
  { cityId: 'london', name: 'Kensington Court Hotel', address: '42 Gloucester Road, Kensington', starClass: 4, nightlyMinor: 24_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar', 'Laundry'], description: 'A converted townhouse two minutes from the Tube, with a small garden and a proper cooked breakfast.' },
  { cityId: 'new_york', name: 'Hudson Yards Loft Hotel', address: '455 West 37th Street, Manhattan', starClass: 4, nightlyMinor: 26_000, amenities: ['Wi-Fi', 'Gym', 'Restaurant', 'Pet friendly'], description: 'Loft rooms with brick walls and a shared work lounge, one block from the High Line.' },
  { cityId: 'paris', name: 'Rue Cler Boutique Hotel', address: '9 Rue Cler, 7th arrondissement', starClass: 4, nightlyMinor: 23_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar'], description: 'Sixteen rooms above the market street, with a courtyard for breakfast and the Eiffel Tower at the corner.' },
  { cityId: 'tokyo', name: 'Shibuya Lantern Hotel', address: '2-11 Udagawacho, Shibuya', starClass: 3, nightlyMinor: 20_000, amenities: ['Wi-Fi', 'Laundry', 'Restaurant'], description: 'Compact, quiet rooms behind the crossing, with a basement bath house and a 24-hour rice counter.' },
  { cityId: 'riyadh', name: 'Olaya Business Hotel', address: 'King Fahd Road, Olaya District', starClass: 5, nightlyMinor: 17_000, amenities: ['Wi-Fi', 'Pool', 'Gym', 'Parking', 'Airport shuttle'], description: 'Built for long stays: meeting rooms, a shaded pool deck and a shuttle to King Khalid every hour.' },
  { cityId: 'frankfurt', name: 'Main Riverside Hotel', address: 'Schaumainkai 21, Sachsenhausen', starClass: 4, nightlyMinor: 19_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar', 'Gym'], description: 'Museum-bank address with river views, ten minutes on foot from the old town and the U-Bahn.' },
  { cityId: 'luxor', name: 'Nile West Bank Lodge', address: 'Gezira El Bairat, West Bank', starClass: 3, nightlyMinor: 7_000, amenities: ['Wi-Fi', 'Pool', 'Breakfast'], description: 'A low garden lodge facing the Theban hills, with bicycles and a rooftop breakfast.' },
  { cityId: 'istanbul', name: 'Bosphorus Terrace Hotel', address: 'Cankurtaran Mahallesi, Sultanahmet', starClass: 4, nightlyMinor: 12_000, amenities: ['Wi-Fi', 'Breakfast', 'Rooftop terrace'], description: 'A terrace over the Marmara, five minutes from Hagia Sophia and the tram stop.' },
  { cityId: 'doha', name: 'Corniche Pearl Hotel', address: 'Al Corniche Street, West Bay', starClass: 5, nightlyMinor: 19_000, amenities: ['Wi-Fi', 'Pool', 'Spa', 'Gym', 'Restaurant'], description: 'A curved tower on the Corniche with a shaded pool deck and a dhow pier at the door.' },
  { cityId: 'singapore', name: 'Marina Garden Hotel', address: '18 Marina Boulevard, Downtown Core', starClass: 5, nightlyMinor: 21_000, amenities: ['Wi-Fi', 'Pool', 'Gym', 'Breakfast'], description: 'Glasshouse rooms beside Gardens by the Bay, with an infinity pool facing the skyline.' },
  { cityId: 'bangkok', name: 'Chao Phraya Riverside Inn', address: '77 Charoen Krung Road, Bang Rak', starClass: 3, nightlyMinor: 9_000, amenities: ['Wi-Fi', 'Pool', 'Breakfast', 'Laundry'], description: 'A small riverside inn with a ferry pier next door and a courtyard pool under frangipani.' },
  { cityId: 'sydney', name: 'Harbour Rocks Hotel', address: '55 Harrington Street, The Rocks', starClass: 4, nightlyMinor: 22_000, amenities: ['Wi-Fi', 'Bar', 'Restaurant', 'Gym'], description: 'Sandstone heritage rooms a block from Circular Quay, with a rooftop bar facing the bridge.' },
  { cityId: 'barcelona', name: 'Eixample Terrace Hotel', address: 'Carrer de Mallorca 245, Eixample', starClass: 4, nightlyMinor: 15_000, amenities: ['Wi-Fi', 'Pool', 'Breakfast', 'Rooftop terrace'], description: 'Modernista ceilings, a plunge pool on the roof and the Sagrada Familia fifteen minutes away.' },
  { cityId: 'rome', name: 'Trastevere Courtyard Hotel', address: 'Via della Lungaretta 88, Trastevere', starClass: 4, nightlyMinor: 16_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar'], description: 'Cobbled lanes outside, a jasmine courtyard inside, and a ten-minute walk across the river.' },
  { cityId: 'amsterdam', name: 'Jordaan Canal House', address: 'Prinsengracht 318, Jordaan', starClass: 4, nightlyMinor: 18_000, amenities: ['Wi-Fi', 'Breakfast', 'Laundry'], description: 'A narrow 17th-century canal house with steep stairs, tall windows and a breakfast room at the back.' },
  { cityId: 'zurich', name: 'Limmat Quay Hotel', address: 'Limmatquai 72, Old Town', starClass: 4, nightlyMinor: 24_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar', 'Gym'], description: 'Right on the river, with a tram at the door and a sauna on the top floor.' },
  { cityId: 'athens', name: 'Plaka Acropolis Hotel', address: 'Adrianou 112, Plaka', starClass: 3, nightlyMinor: 13_000, amenities: ['Wi-Fi', 'Breakfast', 'Rooftop terrace'], description: 'A quiet Plaka house with a roof garden looking straight up at the Acropolis.' },
  { cityId: 'marrakesh', name: 'Medina Riad Collection', address: 'Derb Jdid 14, Medina', starClass: 4, nightlyMinor: 9_000, amenities: ['Wi-Fi', 'Pool', 'Breakfast', 'Rooftop terrace'], description: 'Three linked riads around a tiled courtyard, with a small pool and a roof terrace for dinner.' },
  { cityId: 'cape_town', name: 'Table Bay View Hotel', address: '1 Bree Street, City Bowl', starClass: 4, nightlyMinor: 11_000, amenities: ['Wi-Fi', 'Pool', 'Gym', 'Breakfast'], description: 'Rooms facing the mountain, a courtyard pool and a short walk to the V&A Waterfront shuttle.' },
  { cityId: 'toronto', name: 'Harbourfront Maple Hotel', address: '255 Queens Quay West, Harbourfront', starClass: 4, nightlyMinor: 18_000, amenities: ['Wi-Fi', 'Gym', 'Restaurant', 'Parking'], description: 'Lake-facing rooms beside the ferry terminal, with a winter garden lobby and an all-day kitchen.' },
  { cityId: 'los_angeles', name: 'Sunset Boulevard Hotel', address: '8400 Sunset Boulevard, West Hollywood', starClass: 4, nightlyMinor: 20_000, amenities: ['Wi-Fi', 'Pool', 'Gym', 'Parking'], description: 'A 1960s motor hotel restored with a courtyard pool and rooms that open onto the garden.' },
  { cityId: 'san_francisco', name: 'Nob Hill Cable Car Hotel', address: '1075 California Street, Nob Hill', starClass: 5, nightlyMinor: 22_000, amenities: ['Wi-Fi', 'Spa', 'Bar', 'Gym'], description: 'A hilltop address where the cable car stops at the door and the bay shows up on the top floors.' },
  { cityId: 'seoul', name: 'Bukchon Hanok Suites', address: '31 Bukchon-ro 5-gil, Jongno-gu', starClass: 4, nightlyMinor: 16_000, amenities: ['Wi-Fi', 'Breakfast', 'Laundry'], description: 'Restored hanok rooms around a stone courtyard, five minutes from Gyeongbokgung.' },
  { cityId: 'osaka', name: 'Dotonbori Bridge Hotel', address: '1-7-5 Dotonbori, Chuo-ku', starClass: 3, nightlyMinor: 15_000, amenities: ['Wi-Fi', 'Restaurant', 'Laundry'], description: 'Right on the canal, with blackout curtains for the neon and a late-night noodle counter.' },
  { cityId: 'lisbon', name: 'Alfama Tile House', address: 'Rua dos Remedios 61, Alfama', starClass: 3, nightlyMinor: 14_000, amenities: ['Wi-Fi', 'Breakfast', 'Rooftop terrace'], description: 'Tiled rooms on a steep Alfama lane, with a terrace for the evening and a tram at the corner.' },
  { cityId: 'vienna', name: 'Ringstrasse Palais Hotel', address: 'Schubertring 9, Innere Stadt', starClass: 5, nightlyMinor: 16_000, amenities: ['Wi-Fi', 'Spa', 'Breakfast', 'Bar'], description: 'A Ringstrasse palais with high ceilings, a marble stair and a cafe that stays open late.' },
  { cityId: 'prague', name: 'Old Town Square Residence', address: 'Celetna 22, Stare Mesto', starClass: 4, nightlyMinor: 13_000, amenities: ['Wi-Fi', 'Breakfast', 'Bar'], description: 'Vaulted rooms off the square, with a cellar breakfast room and the clock tower outside.' },
];

const HOTEL_PHOTO_IDS = [
  '1566073771259-6a8506099945',
  '1582719508461-905c673771fd',
  '1611892440504-42a792e24d32',
  '1618773928121-c32242e63f39',
  '1571003123894-1f0594d2b5d9',
  '1590490360182-c33d57733427',
  '1445019980597-93fa8acb246c',
  '1551882547-ff40c63fe5fa',
  '1520250497591-112f2f40a3f4',
  '1564501049412-61c2a3083791',
  '1542314831-068cd1dbfeeb',
  '1584132967334-10e028bd69f7',
  '1455587734955-081b22074882',
  '1502920917128-1aa500764cbd',
  '1559599746-8823b38544c6',
  '1568084680786-a84f91d1153c',
  '1571896349842-33c89424de2d',
  '1596394516093-501ba68a0ba6',
  '1631049307264-da0ec9d70304',
  '1615460549969-36fa19521a4f',
  '1587985064135-0366536eab42',
  '1621293954908-907159247fc8',
  '1602002418082-a4443e081dd1',
  '1540541338287-41700207dee6',
];

function hotelPhotos(index: number): string[] {
  return [0, 1, 2].map(
    (step) =>
      `https://images.unsplash.com/photo-${HOTEL_PHOTO_IDS[(index * 2 + step) % HOTEL_PHOTO_IDS.length]}?auto=format&fit=crop&w=1200&q=80`,
  );
}

const HOTEL_CANCELLATION_TIERS: CancellationTier[] = [
  { daysBefore: 14, refundPercent: 100 },
  { daysBefore: 7, refundPercent: 50 },
  { daysBefore: 1, refundPercent: 0 },
];

const ROOM_TEMPLATES = [
  { roomNumber: '101', type: 'Standard double', beds: 1, maxOccupancy: 2, priceFactor: 1 },
  { roomNumber: '201', type: 'Deluxe twin', beds: 2, maxOccupancy: 3, priceFactor: 1.6 },
  { roomNumber: '301', type: 'Corner suite', beds: 3, maxOccupancy: 5, priceFactor: 2.6 },
];

/* ------------------------------------------------------------------ */
/* Itineraries                                                         */
/* ------------------------------------------------------------------ */

interface ActivitySpec {
  name: string;
  description: string;
  time: string;
  costMinor: number;
  currency: string;
}

interface DaySpec {
  cityId: string;
  notes: string;
  activities: ActivitySpec[];
  budgets: Array<{ category: BudgetCategory; amountMinor: number; currency: string }>;
}

interface TransportSpec {
  mode: string;
  fromCityId: string;
  toCityId: string;
  amountMinor: number;
  currency: string;
  dayIndex: number;
}

interface ItinerarySpec {
  title: string;
  countries: string[];
  startDayOffset: number;
  days: DaySpec[];
  transport: TransportSpec[];
}

const DEMO_ITINERARIES: ItinerarySpec[] = [
  {
    title: 'Cairo and the Nile in Five Days',
    countries: ['EG'],
    startDayOffset: 10,
    days: [
      {
        cityId: 'cairo',
        notes: 'Land, drop the bags and take the corniche at sunset instead of fighting traffic to a museum.',
        activities: [
          { name: 'Khan el-Khalili Bazaar', description: 'Lantern-lit alleys, copper workshops and a mint tea at El Fishawy.', time: '17:30', costMinor: 0, currency: 'EGP' },
          { name: 'Nile corniche walk', description: 'Garden City to the Qasr el-Nil bridge, slowly.', time: '20:00', costMinor: 0, currency: 'EGP' },
        ],
        budgets: [
          { category: 'food', amountMinor: 90_000, currency: 'EGP' },
          { category: 'accommodation', amountMinor: 240_000, currency: 'EGP' },
        ],
      },
      {
        cityId: 'cairo',
        notes: 'Giza before the coaches, the Egyptian Museum after lunch.',
        activities: [
          { name: 'Giza Pyramids and Sphinx', description: 'Enter at opening time and walk the plateau to the second pyramid.', time: '08:00', costMinor: 24_000, currency: 'EGP' },
          { name: 'Egyptian Museum', description: 'Two hours on the ground floor, then the Tutankhamun rooms.', time: '14:00', costMinor: 20_000, currency: 'EGP' },
        ],
        budgets: [
          { category: 'activities', amountMinor: 44_000, currency: 'EGP' },
          { category: 'in_city_transport', amountMinor: 18_000, currency: 'EGP' },
        ],
      },
      {
        cityId: 'luxor',
        notes: 'Fly south in the morning; the east bank is best in the last light.',
        activities: [
          { name: 'Karnak Temple', description: 'The hypostyle hall with the crowds thinning after four.', time: '17:00', costMinor: 22_000, currency: 'EGP' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 150_000, currency: 'EGP' },
          { category: 'food', amountMinor: 60_000, currency: 'EGP' },
        ],
      },
      {
        cityId: 'luxor',
        notes: 'West bank early, then nothing until the felucca.',
        activities: [
          { name: 'Valley of the Kings', description: 'Three tombs before the heat, including KV9.', time: '07:00', costMinor: 30_000, currency: 'EGP' },
          { name: 'Felucca at sunset', description: 'An hour on the river with tea and no engine.', time: '17:30', costMinor: 15_000, currency: 'EGP' },
        ],
        budgets: [{ category: 'activities', amountMinor: 45_000, currency: 'EGP' }],
      },
      {
        cityId: 'luxor',
        notes: 'Slow breakfast, the Luxor Museum, and the flight home.',
        activities: [
          { name: 'Luxor Museum', description: 'Small, cool and well labelled: ninety minutes is enough.', time: '10:00', costMinor: 12_000, currency: 'EGP' },
        ],
        budgets: [{ category: 'food', amountMinor: 40_000, currency: 'EGP' }],
      },
    ],
    transport: [
      { mode: 'Flight', fromCityId: 'cairo', toCityId: 'luxor', amountMinor: 180_000, currency: 'EGP', dayIndex: 2 },
    ],
  },
  {
    title: 'Istanbul to Athens by Ferry',
    countries: ['TR', 'GR'],
    startDayOffset: 18,
    days: [
      {
        cityId: 'istanbul',
        notes: 'Sultanahmet on foot; everything worth seeing is inside twenty minutes.',
        activities: [
          { name: 'Hagia Sophia', description: 'Go at opening; the upper gallery is empty for the first half hour.', time: '09:00', costMinor: 90_000, currency: 'TRY' },
          { name: 'Grand Bazaar', description: 'Ignore the first two streets and keep walking.', time: '15:00', costMinor: 0, currency: 'TRY' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 900_000, currency: 'TRY' },
          { category: 'food', amountMinor: 400_000, currency: 'TRY' },
        ],
      },
      {
        cityId: 'istanbul',
        notes: 'A ferry up the Bosphorus and dinner on the Asian side.',
        activities: [
          { name: 'Bosphorus ferry', description: 'The public line to Anadolu Kavagi, not the tourist boat.', time: '10:30', costMinor: 45_000, currency: 'TRY' },
          { name: 'Kadikoy market dinner', description: 'Pickled everything, grilled fish and a very late tea.', time: '19:30', costMinor: 120_000, currency: 'TRY' },
        ],
        budgets: [{ category: 'in_city_transport', amountMinor: 80_000, currency: 'TRY' }],
      },
      {
        cityId: 'athens',
        notes: 'Fly over in the morning, then Plaka until the light goes.',
        activities: [
          { name: 'Plaka walk', description: 'Adrianou from the Roman Agora to the Anafiotika steps.', time: '17:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 39_000, currency: 'EUR' },
          { category: 'food', amountMinor: 22_000, currency: 'EUR' },
        ],
      },
      {
        cityId: 'athens',
        notes: 'Acropolis at opening, then a long lunch and the airport.',
        activities: [
          { name: 'Acropolis of Athens', description: 'Through the south slope entrance to skip the tour queues.', time: '08:00', costMinor: 2_000, currency: 'EUR' },
        ],
        budgets: [{ category: 'activities', amountMinor: 4_000, currency: 'EUR' }],
      },
    ],
    transport: [
      { mode: 'Flight', fromCityId: 'istanbul', toCityId: 'athens', amountMinor: 480_000, currency: 'TRY', dayIndex: 2 },
    ],
  },
  {
    title: 'Tokyo and Osaka Rail Week',
    countries: ['JP'],
    startDayOffset: 25,
    days: [
      {
        cityId: 'tokyo',
        notes: 'Shibuya base; the first day is for walking, not for trains.',
        activities: [
          { name: 'Meiji Jingu', description: 'The forest approach from Harajuku gate before nine.', time: '09:00', costMinor: 0, currency: 'JPY' },
          { name: 'Shibuya crossing at dusk', description: 'Watch from the station walkway, then go down into it.', time: '18:00', costMinor: 0, currency: 'JPY' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 84_000, currency: 'JPY' },
          { category: 'food', amountMinor: 30_000, currency: 'JPY' },
        ],
      },
      {
        cityId: 'tokyo',
        notes: 'Market breakfast and the old east side.',
        activities: [
          { name: 'Tsukiji Outer Market', description: 'Tamagoyaki, uni and a standing coffee before eight.', time: '07:30', costMinor: 3_500, currency: 'JPY' },
          { name: 'Yanaka walk', description: 'Cemetery lanes, a cat street and an old sweet shop.', time: '14:00', costMinor: 1_200, currency: 'JPY' },
        ],
        budgets: [{ category: 'food', amountMinor: 12_000, currency: 'JPY' }],
      },
      {
        cityId: 'osaka',
        notes: 'Shinkansen at nine, Dotonbori by six.',
        activities: [
          { name: 'Shinkansen to Shin-Osaka', description: 'Green car if you can; the Mt Fuji side is the right-hand window.', time: '09:00', costMinor: 14_000, currency: 'JPY' },
          { name: 'Dotonbori at night', description: 'Takoyaki, then the river walk past the Glico sign.', time: '18:30', costMinor: 4_500, currency: 'JPY' },
        ],
        budgets: [{ category: 'accommodation', amountMinor: 66_000, currency: 'JPY' }],
      },
      {
        cityId: 'osaka',
        notes: 'Castle in the morning, Kuromon at lunch.',
        activities: [
          { name: 'Osaka Castle', description: 'The park is free and better than the museum inside.', time: '09:00', costMinor: 600, currency: 'JPY' },
          { name: 'Kuromon Ichiba Market', description: 'Grilled scallops and strawberries at a stall counter.', time: '13:00', costMinor: 3_800, currency: 'JPY' },
        ],
        budgets: [{ category: 'activities', amountMinor: 5_000, currency: 'JPY' }],
      },
      {
        cityId: 'tokyo',
        notes: 'Back to Tokyo, last shopping, early flight.',
        activities: [
          { name: 'Ginza bookshops', description: 'Two floors of stationery and a very good coffee upstairs.', time: '15:00', costMinor: 2_200, currency: 'JPY' },
        ],
        budgets: [{ category: 'in_city_transport', amountMinor: 8_000, currency: 'JPY' }],
      },
    ],
    transport: [
      { mode: 'Train', fromCityId: 'tokyo', toCityId: 'osaka', amountMinor: 1_400_000, currency: 'JPY', dayIndex: 2 },
      { mode: 'Train', fromCityId: 'osaka', toCityId: 'tokyo', amountMinor: 1_400_000, currency: 'JPY', dayIndex: 4 },
    ],
  },
  {
    title: 'Barcelona and Rome in Four Days',
    countries: ['ES', 'IT'],
    startDayOffset: 33,
    days: [
      {
        cityId: 'barcelona',
        notes: 'Gaudi first, then the sea.',
        activities: [
          { name: 'Sagrada Familia', description: 'Booked slot at ten; the morning light through the east windows is the reason.', time: '10:00', costMinor: 2_600, currency: 'EUR' },
          { name: 'Park Guell', description: 'The free upper paths have the better view of the city.', time: '16:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 45_000, currency: 'EUR' },
          { category: 'food', amountMinor: 18_000, currency: 'EUR' },
        ],
      },
      {
        cityId: 'barcelona',
        notes: 'Market lunch, an afternoon on the sand, vermouth at seven.',
        activities: [
          { name: 'La Boqueria', description: 'Go to the back stalls, where the locals actually buy.', time: '11:00', costMinor: 1_400, currency: 'EUR' },
          { name: 'Barceloneta beach', description: 'A towel and a book; nothing more ambitious than that.', time: '15:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [{ category: 'food', amountMinor: 9_000, currency: 'EUR' }],
      },
      {
        cityId: 'rome',
        notes: 'Fly in, drop bags, walk the ancient centre until dinner.',
        activities: [
          { name: 'Colosseum', description: 'Late slot, when the west side is in shade.', time: '16:30', costMinor: 1_800, currency: 'EUR' },
          { name: 'Trastevere dinner', description: 'Cacio e pepe at a table that has not changed since 1974.', time: '20:30', costMinor: 4_200, currency: 'EUR' },
        ],
        budgets: [{ category: 'accommodation', amountMinor: 48_000, currency: 'EUR' }],
      },
      {
        cityId: 'rome',
        notes: 'Museums in the morning, fountains on the way to the airport.',
        activities: [
          { name: 'Vatican Museums', description: 'Enter at eight and go straight to the Sistine Chapel.', time: '08:00', costMinor: 2_000, currency: 'EUR' },
          { name: 'Trevi Fountain', description: 'Two coins, no photo queue at midday.', time: '13:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [{ category: 'activities', amountMinor: 4_000, currency: 'EUR' }],
      },
    ],
    transport: [
      { mode: 'Flight', fromCityId: 'barcelona', toCityId: 'rome', amountMinor: 12_000, currency: 'EUR', dayIndex: 2 },
    ],
  },
  {
    title: 'London, Paris and Amsterdam by Rail',
    countries: ['GB', 'FR', 'NL'],
    startDayOffset: 45,
    days: [
      {
        cityId: 'london',
        notes: 'One museum, one market, no tube before ten.',
        activities: [
          { name: 'British Museum', description: 'Rooms 40 to 45 first, then the Great Court for coffee.', time: '10:00', costMinor: 0, currency: 'GBP' },
          { name: 'Borough Market', description: 'Lunch from three different stalls and eat standing up.', time: '13:30', costMinor: 1_800, currency: 'GBP' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 42_000, currency: 'GBP' },
          { category: 'food', amountMinor: 9_000, currency: 'GBP' },
        ],
      },
      {
        cityId: 'paris',
        notes: 'Eurostar at nine, Orsay in the afternoon.',
        activities: [
          { name: 'Eurostar to Paris', description: 'Standard is fine; sit on the left for the Kent coast.', time: '09:00', costMinor: 9_500, currency: 'GBP' },
          { name: 'Musee d Orsay', description: 'The fifth floor first, before the tour groups reach it.', time: '15:30', costMinor: 1_600, currency: 'EUR' },
        ],
        budgets: [{ category: 'accommodation', amountMinor: 40_000, currency: 'EUR' }],
      },
      {
        cityId: 'paris',
        notes: 'Montmartre early, the river late.',
        activities: [
          { name: 'Montmartre', description: 'Up the back stairs from Lamarck, down through the vineyard.', time: '09:30', costMinor: 0, currency: 'EUR' },
          { name: 'Seine evening walk', description: 'Ile de la Cite to the Pont Alexandre III.', time: '19:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [{ category: 'food', amountMinor: 11_000, currency: 'EUR' }],
      },
      {
        cityId: 'amsterdam',
        notes: 'Thalys in the morning, Jordaan in the afternoon.',
        activities: [
          { name: 'Thalys to Amsterdam', description: 'Two hours twenty, and the coffee car is worth it.', time: '08:30', costMinor: 7_200, currency: 'EUR' },
          { name: 'Jordaan canals', description: 'Prinsengracht to the Noordermarkt, slowly, on foot.', time: '15:00', costMinor: 0, currency: 'EUR' },
        ],
        budgets: [{ category: 'accommodation', amountMinor: 38_000, currency: 'EUR' }],
      },
      {
        cityId: 'amsterdam',
        notes: 'Rijksmuseum at opening, Vondelpark after.',
        activities: [
          { name: 'Rijksmuseum', description: 'The Night Watch first, then the dollhouses.', time: '09:00', costMinor: 2_500, currency: 'EUR' },
          { name: 'Vondelpark', description: 'A rented bike and no destination.', time: '14:00', costMinor: 1_200, currency: 'EUR' },
        ],
        budgets: [{ category: 'activities', amountMinor: 4_000, currency: 'EUR' }],
      },
    ],
    transport: [
      { mode: 'Train', fromCityId: 'london', toCityId: 'paris', amountMinor: 9_500, currency: 'GBP', dayIndex: 1 },
      { mode: 'Train', fromCityId: 'paris', toCityId: 'amsterdam', amountMinor: 7_200, currency: 'EUR', dayIndex: 3 },
    ],
  },
  {
    title: 'Dubai and Doha Long Weekend',
    countries: ['AE', 'QA'],
    startDayOffset: 58,
    days: [
      {
        cityId: 'dubai',
        notes: 'One tall building, one long walk, an early night.',
        activities: [
          { name: 'Burj Khalifa observation deck', description: 'Book the sunset slot a week out; it sells out first.', time: '17:30', costMinor: 16_900, currency: 'AED' },
          { name: 'Dubai Marina walk', description: 'The full loop, then dinner at the far end.', time: '20:00', costMinor: 0, currency: 'AED' },
        ],
        budgets: [
          { category: 'accommodation', amountMinor: 84_000, currency: 'AED' },
          { category: 'food', amountMinor: 22_000, currency: 'AED' },
        ],
      },
      {
        cityId: 'dubai',
        notes: 'The old creek side, which is the part worth remembering.',
        activities: [
          { name: 'Al Fahidi Historical District', description: 'Wind towers, a courtyard cafe and the coffee museum.', time: '09:30', costMinor: 0, currency: 'AED' },
          { name: 'Gold and spice souk', description: 'An abra across the creek costs one dirham.', time: '16:00', costMinor: 100, currency: 'AED' },
        ],
        budgets: [{ category: 'in_city_transport', amountMinor: 4_000, currency: 'AED' }],
      },
      {
        cityId: 'doha',
        notes: 'Fly over at noon, Souq Waqif after dark.',
        activities: [
          { name: 'Museum of Islamic Art', description: 'The building is half the reason; the ceramics are the other half.', time: '15:00', costMinor: 0, currency: 'QAR' },
          { name: 'Souq Waqif', description: 'Falcon market, then a table in the square.', time: '19:30', costMinor: 12_000, currency: 'QAR' },
        ],
        budgets: [{ category: 'accommodation', amountMinor: 76_000, currency: 'QAR' }],
      },
    ],
    transport: [
      { mode: 'Flight', fromCityId: 'dubai', toCityId: 'doha', amountMinor: 42_000, currency: 'AED', dayIndex: 2 },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Blog stories                                                        */
/* ------------------------------------------------------------------ */

interface PostSpec {
  title: string;
  tags: string[];
  body: string;
  comments: Array<{ author: DemoRole; body: string }>;
  likes: DemoRole[];
  itineraryTitle?: string;
}

const DEMO_POSTS: PostSpec[] = [
  {
    title: 'Five days in Cairo: what I would do again',
    tags: ['cairo', 'egypt', 'slow-travel'],
    itineraryTitle: 'Cairo and the Nile in Five Days',
    body: [
      '<h2>Why Cairo rewards a slower pace</h2>',
      '<p>I landed with a list of six sights and left having done three, which turned out to be the right trade. Cairo is loud, hot and generous, and it punishes anyone who treats it as a checklist.</p>',
      '<h2>The mornings that worked</h2>',
      '<p>Giza at opening time is worth the alarm. By nine the coaches arrive and the plateau turns into a car park. Go at eight, walk to the far side of the second pyramid, and you will have the sand to yourself.</p>',
      '<ul><li>Giza plateau at 08:00, before the coaches.</li><li>The Egyptian Museum on a weekday afternoon, when the school groups have gone.</li><li>Khan el-Khalili after dark, when the workshops are still lit.</li></ul>',
      '<blockquote>Nothing in Cairo happens on time, and everything happens eventually.</blockquote>',
      '<p>My advice is to <strong>book one night more than you think you need</strong>. You will want a <em>slow</em> afternoon by the river, and you will not get one if every day starts at seven.</p>',
      '<p>For the practical side I leaned on the <a href="https://www.egypt.travel/">Egyptian tourism board</a> site and the metro map on my phone, and that was enough.</p>',
    ].join(''),
    comments: [
      { author: 'hotel_moderator', body: 'The corniche at sunset is the single best free thing in the city. Ask any hotel for the Garden City end rather than the tourist boat piers.' },
      { author: 'airline_moderator', body: 'Worth adding: the airport bus is a fraction of the taxi fare if you land before midnight.' },
    ],
    likes: ['hotel_moderator', 'admin'],
  },
  {
    title: 'How I plan a rail week in Japan without overbooking',
    tags: ['japan', 'rail', 'planning'],
    itineraryTitle: 'Tokyo and Osaka Rail Week',
    body: [
      '<h2>Two cities, one pass, zero regrets</h2>',
      '<p>The temptation with a Japan rail week is to add a fourth city. Do not. Two bases with day trips beats four hotel check-ins, and you spend the money on food instead of luggage forwarding.</p>',
      '<h2>What I actually booked</h2>',
      '<ul><li>Tokyo for three nights, Osaka for two, both within ten minutes of a station.</li><li>One shinkansen leg each way, reserved seats, no pass arithmetic.</li><li>Nothing else in advance except the first night dinner.</li></ul>',
      '<p>The <strong>pass only pays</strong> if you take three long legs. For two, a pair of reserved tickets is cheaper and far less paperwork.</p>',
      '<blockquote>Every hour spent optimising a rail pass is an hour not spent in a kissaten.</blockquote>',
      '<p>I read the <a href="https://www.japan-guide.com/e/e2018.html">Japan Guide rail pages</a> once, wrote the two dates on a card, and stopped thinking about it.</p>',
      '<p>One thing I would change: <em>book the Osaka hotel near Namba</em>, not Shin-Osaka. The station is convenient for exactly one hour of the trip.</p>',
    ].join(''),
    comments: [
      { author: 'admin', body: 'The luggage forwarding point is underrated. One bag sent ahead costs less than a day of dragging it through Shinjuku.' },
    ],
    likes: ['airline_moderator', 'admin', 'hotel_moderator'],
  },
  {
    title: 'The case for a slow morning in Istanbul',
    tags: ['istanbul', 'turkey', 'city-break'],
    itineraryTitle: 'Istanbul to Athens by Ferry',
    body: [
      '<h2>Skip the first queue</h2>',
      '<p>Everyone tells you to be at Hagia Sophia for opening. That is correct, but the second-best decision I made was to leave the rest of the morning empty and sit in a courtyard with tea until noon.</p>',
      '<h2>Three hours, no plan</h2>',
      '<ul><li>Breakfast at a kahvalti place with no English menu.</li><li>Walk downhill towards the water until you hit a ferry pier.</li><li>Take the ferry one stop, get off, walk back.</li></ul>',
      '<p>The public Bosphorus line is the honest version of the tourist cruise: same water, a tenth of the price, and you share it with commuters.</p>',
      '<blockquote>A city with three empires in it does not need to be rushed through in two days.</blockquote>',
      '<p>If you only have a weekend, pick <strong>one</strong> mosque, <strong>one</strong> market and <strong>one</strong> ferry. That is a full trip.</p>',
      '<p>Background reading that actually helped: the <a href="https://www.metmuseum.org/toah/hd/ihst/hd_ihst.htm">Met essay on Istanbul</a>.</p>',
    ].join(''),
    comments: [
      { author: 'hotel_moderator', body: 'Sultanahmet hotels will hold your bags after checkout, which makes that last slow morning possible.' },
    ],
    likes: ['hotel_moderator'],
  },
  {
    title: 'Barcelona in April: markets, vermouth and no museum queues',
    tags: ['barcelona', 'spain', 'spring'],
    itineraryTitle: 'Barcelona and Rome in Four Days',
    body: [
      '<h2>April is the right month</h2>',
      '<p>Warm enough to eat outside, quiet enough to walk into the Sagrada Familia on a same-week booking. By June that sentence is false.</p>',
      '<h2>How the days went</h2>',
      '<ul><li>La Boqueria at eleven, but only the back stalls where the prices are for locals.</li><li>Barceloneta in the afternoon, with a towel and no ambitions.</li><li>Vermouth at seven, dinner at ten, which is early by local standards.</li></ul>',
      '<p>The Gaudi sites are worth the money once. <strong>Park Guell is free</strong> from the upper paths, and the view is the part you came for.</p>',
      '<blockquote>Book the timed entry, then forget the schedule and let the city fill the gaps.</blockquote>',
      '<p>I used the <a href="https://www.barcelonaturisme.com/">Barcelona tourism site</a> only for opening hours, and <em>never</em> for restaurant recommendations.</p>',
    ].join(''),
    comments: [
      { author: 'admin', body: 'The back-of-Boqueria tip is the whole post. Front stalls are a different city with different prices.' },
      { author: 'airline_moderator', body: 'April flights into BCN are noticeably cheaper on Tuesdays, if the dates are flexible.' },
    ],
    likes: ['admin', 'airline_moderator'],
  },
  {
    title: 'A long weekend in Doha on a mid-range budget',
    tags: ['doha', 'qatar', 'budget'],
    itineraryTitle: 'Dubai and Doha Long Weekend',
    body: [
      '<h2>Three days is the honest number</h2>',
      '<p>Doha is compact, air-conditioned and easy to underestimate. Three days covers the museum, the souq and one desert morning without ever feeling rushed.</p>',
      '<h2>Where the money went</h2>',
      '<ul><li>Two nights in West Bay, which is walkable to the Corniche.</li><li>One dhow ride at sunset, negotiated at the pier rather than online.</li><li>Almost everything else on food, which is the point.</li></ul>',
      '<p>The <strong>Museum of Islamic Art</strong> is free and the building alone justifies the trip. Go at three, stay until the light changes.</p>',
      '<blockquote>Every guide says to see the skyline from the water. Every guide is right.</blockquote>',
      '<p>For the metro and the museum timings I used the <a href="https://visitqatar.com/">Visit Qatar</a> site, which is unusually accurate.</p>',
    ].join(''),
    comments: [
      { author: 'airline_moderator', body: 'The metro day pass covers the airport line too, which nobody tells you at arrivals.' },
    ],
    likes: ['hotel_moderator', 'admin'],
  },
  {
    title: 'London to Amsterdam by train: the honest comparison',
    tags: ['rail', 'europe', 'london'],
    itineraryTitle: 'London, Paris and Amsterdam by Rail',
    body: [
      '<h2>Train versus plane, with real numbers</h2>',
      '<p>On paper the flight is faster. In practice, city centre to city centre, the train wins by about ninety minutes and loses nothing to security queues.</p>',
      '<ul><li>Eurostar London to Paris: two hours twenty, city centre to city centre.</li><li>Thalys Paris to Amsterdam: three hours twenty, same story.</li><li>Flying the same route: four hours door to door on a good day.</li></ul>',
      '<h2>What it costs you</h2>',
      '<p>Booked three weeks out, the rail legs came to <strong>less</strong> than the flight plus two airport transfers. Booked three days out, they cost double.</p>',
      '<blockquote>Rail is a booking-discipline tax, and it is worth paying.</blockquote>',
      '<p>Timetables and fares: <a href="https://www.eurostar.com/">Eurostar</a> and <a href="https://www.eurail.com/">Eurail</a>. Ignore the resellers.</p>',
      '<p>The one real downside is <em>luggage</em>: there is no hold, so pack as if you were flying hand-luggage only.</p>',
    ].join(''),
    comments: [
      { author: 'admin', body: 'The three-week rule matches my experience exactly. Anything inside ten days and the plane wins on price.' },
      { author: 'hotel_moderator', body: 'Amsterdam hotels near Centraal are worth the premium on a rail trip, since you arrive on foot.' },
    ],
    likes: ['admin', 'hotel_moderator', 'airline_moderator'],
  },
  {
    title: 'Packing for a two-week trip in one carry-on',
    tags: ['packing', 'carry-on', 'tips'],
    body: [
      '<h2>The rule that made it work</h2>',
      '<p>Two weeks, one bag, four cities. The rule was not "pack less", it was <strong>do laundry once every five days</strong> and plan for it.</p>',
      '<h2>What went in</h2>',
      '<ul><li>Five tops, two trousers, one warm layer, one rain shell.</li><li>Three pairs of socks and underwear, washed in a sink on day five.</li><li>One pair of shoes worn, one packed flat.</li></ul>',
      '<blockquote>Every item you pack is something you will carry up four flights of stairs.</blockquote>',
      '<p>The thing I got wrong was <em>cables</em>. One adapter and one multi-port charger replaced four separate bricks on the second trip.</p>',
      '<p>The airline cabin rules I checked before leaving: <a href="https://www.iata.org/en/programs/ops-infra/baggage/">IATA baggage guidance</a>.</p>',
    ].join(''),
    comments: [
      { author: 'airline_moderator', body: 'Worth checking the carrier rather than IATA for the actual size limit; they differ by a couple of centimetres.' },
    ],
    likes: ['airline_moderator', 'admin'],
  },
  {
    title: 'What a good hotel breakfast is actually worth',
    tags: ['hotels', 'breakfast', 'value'],
    body: [
      '<h2>The ten-euro test</h2>',
      '<p>A hotel breakfast is worth paying for when it saves you a trip, not when it saves you money. That distinction decides whether I take the rate with breakfast or walk to a bakery.</p>',
      '<h2>When I take it</h2>',
      '<ul><li>Early departure: nothing else is open at six.</li><li>Remote location: no cafe within ten minutes on foot.</li><li>Long stay: the routine is worth more than the food.</li></ul>',
      '<p>When none of those hold, a <strong>good bakery two streets away</strong> beats a buffet every single time.</p>',
      '<blockquote>The best breakfast I had last year cost four euros and involved standing up.</blockquote>',
      '<p>It is also the easiest thing to check before booking: read the reviews for the word <em>breakfast</em> and see whether anyone mentions it unprompted.</p>',
      '<p>If you want the industry view, the <a href="https://www.hospitalitynet.org/">Hospitality Net</a> write-ups on F&amp;B margins are grimly entertaining.</p>',
    ].join(''),
    comments: [
      { author: 'hotel_moderator', body: 'From the other side of the desk: a buffet is priced into the rate whether you eat it or not, unless it is explicitly optional.' },
      { author: 'admin', body: 'The "does anyone mention it unprompted" test works for gyms and pools too.' },
    ],
    likes: ['hotel_moderator'],
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** The four references the demo traveller's bookings are keyed by. */
const FLIGHT_BOOKING_REFERENCE = 'FL-DEMO0001';
const UPCOMING_HOTEL_REFERENCE = 'HT-DEMO0001';
const COMPLETED_HOTEL_REFERENCE = 'HT-DEMO0002';

export interface DemoSeedCounts {
  countries: number;
  cities: number;
  airports: number;
  attractions: number;
  exchangeRates: number;
  airlines: number;
  flights: number;
  seats: number;
  hotels: number;
  rooms: number;
  users: number;
  itineraries: number;
  posts: number;
  comments: number;
  likes: number;
  flightBookings: number;
  hotelBookings: number;
  roomNights: number;
  payments: number;
  reviews: number;
  favourites: number;
}

export interface DemoSeedSummary {
  now: Date;
  platformCurrency: string;
  /** Rows removed because they fell out of the demo flight list. */
  staleFlightsRemoved: number;
  counts: DemoSeedCounts;
}

function modelFor<T>(connection: Connection, name: string, schema: Schema): Model<T> {
  return (connection.models[name] ?? connection.model(name, schema)) as unknown as Model<T>;
}

/**
 * One upsert, keyed by the caller's filter. `setDefaultsOnInsert` keeps the
 * schema's own defaults (a cabin's `held`, a room's `lockVersion`) authoritative
 * instead of restating them here.
 */
async function upsertDoc<T>(
  model: Model<T>,
  filter: FilterQuery<NoInfer<T>>,
  update: Record<string, unknown>,
): Promise<void> {
  await model.updateOne(filter, update as unknown as UpdateQuery<T>, {
    upsert: true,
    setDefaultsOnInsert: true,
  });
}

async function upsertAndGetId<T>(
  model: Model<T>,
  filter: FilterQuery<NoInfer<T>>,
  update: Record<string, unknown>,
): Promise<Types.ObjectId> {
  const doc = (await model
    .findOneAndUpdate(filter, update as unknown as UpdateQuery<T>, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    })
    .exec()) as { _id: Types.ObjectId } | null;
  if (!doc) throw new Error('Demo seed: an upsert returned no document.');
  return doc._id;
}

function isoDate(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/**
 * A demo account. The password is random, hashed on first insert and never
 * printed: the demo accounts are for the UI, not for logging in by hand.
 */
async function ensureDemoUser(
  users: Model<User>,
  spec: DemoAccountSpec,
  currency: string,
  now: Date,
  binding: { providerType?: ProviderType; providerId?: Types.ObjectId },
  logger: Logger,
): Promise<Types.ObjectId> {
  const existing = (await users
    .findOne({ email: spec.email })
    .select('_id')
    .lean()
    .exec()) as { _id: Types.ObjectId } | null;

  const shared: Record<string, unknown> = {
    name: spec.name,
    role: spec.role,
    status: 'active',
    preferredCurrency: currency,
    mustChangePassword: false,
    consentAcceptedAt: now,
    emailVerifiedAt: now,
    failedLoginAttempts: 0,
  };
  if (binding.providerType && binding.providerId) {
    shared.providerType = binding.providerType;
    shared.providerId = binding.providerId;
  }

  if (existing) {
    await upsertDoc(users, { _id: existing._id }, { $set: shared, $unset: { lockedUntil: '' } });
    return existing._id;
  }

  const password = `Demo-${randomBytes(18).toString('base64url')}9`;
  const created = (await users.create({
    ...shared,
    email: spec.email,
    passwordHash: await hashPassword(password),
  })) as unknown as { _id: Types.ObjectId };
  logger.log(`Created ${spec.email} (password random, never printed).`);
  return created._id;
}

/* ------------------------------------------------------------------ */
/* The seed                                                            */
/* ------------------------------------------------------------------ */

/**
 * Writes the whole demo dataset against an open connection. Safe to run any
 * number of times: every write is an upsert on a stable key, so a second run
 * adds no rows and breaks no unique index.
 */
export async function runDemoSeed(
  connection: Connection,
  options: { now?: Date; platformCurrency?: string } = {},
): Promise<DemoSeedSummary> {
  const now = options.now ?? new Date();
  const currency = (options.platformCurrency ?? DEFAULT_PLATFORM_CURRENCY).toUpperCase();
  const logger = new Logger('DemoSeed');
  const timezone = new TimezoneService();
  const nowMs = now.getTime();
  const at = (days: number): Date => new Date(nowMs + days * DAY_MS);

  const countries = modelFor<Country>(connection, 'Country', CountrySchema);
  const cities = modelFor<City>(connection, 'City', CitySchema);
  const airports = modelFor<Airport>(connection, 'Airport', AirportSchema);
  const attractions = modelFor<Attraction>(connection, 'Attraction', AttractionSchema);
  const exchangeRates = modelFor<ExchangeRate>(connection, 'ExchangeRate', ExchangeRateSchema);
  const airlines = modelFor<Airline>(connection, 'Airline', AirlineSchema);
  const flights = modelFor<Flight>(connection, 'Flight', FlightSchema);
  const seats = modelFor<Seat>(connection, 'Seat', SeatSchema);
  const hotels = modelFor<HotelRecord>(connection, 'Hotel', HotelSchema);
  const rooms = modelFor<Room>(connection, 'Room', RoomSchema);
  const users = modelFor<User>(connection, User.name, UserSchema);
  const itineraries = modelFor<Itinerary>(connection, 'Itinerary', ItinerarySchema);
  const posts = modelFor<Post>(connection, 'Post', PostSchema);
  const comments = modelFor<Comment>(connection, 'Comment', CommentSchema);
  const likes = modelFor<Like>(connection, 'Like', LikeSchema);
  const flightBookings = modelFor<FlightBookingModel>(
    connection,
    'FlightBooking',
    FlightBookingSchema,
  );
  const hotelBookings = modelFor<HotelBookingModel>(connection, 'HotelBooking', HotelBookingSchema);
  const roomNights = modelFor<RoomNightModel>(connection, 'RoomNight', RoomNightSchema);
  const reviews = modelFor<ReviewModel>(connection, 'Review', ReviewSchema);
  const payments = modelFor<Payment>(connection, 'Payment', PaymentSchema);
  const favourites = modelFor<Favourite>(connection, 'Favourite', FavouriteSchema);

  /* 1. Reference data: string `_id`s, so the upsert key is the CSV natural key. */
  for (const row of DEMO_COUNTRIES) await upsertDoc(countries, { _id: row._id }, { $set: row });
  for (const row of DEMO_CITIES) await upsertDoc(cities, { _id: row._id }, { $set: row });
  for (const row of DEMO_AIRPORTS) await upsertDoc(airports, { _id: row._id }, { $set: row });
  for (const row of DEMO_ATTRACTIONS) {
    await upsertDoc(attractions, { _id: row._id }, { $set: row });
  }

  /* 2. One FX snapshot for today, every seeded currency against the platform's. */
  const baseUnits = UNITS_PER_USD[currency] ?? 1;
  const rates: Record<string, number> = {};
  for (const [code, units] of Object.entries(UNITS_PER_USD)) {
    rates[code] = Number((units / baseUnits).toFixed(6));
  }
  rates[currency] = 1;
  await upsertDoc(
    exchangeRates,
    { date: isoDate(now), base: currency },
    { $set: { rates, fetchedAt: now } },
  );

  /* 3. Four carriers, keyed by IATA code. */
  const airlineIdByCode = new Map<string, Types.ObjectId>();
  for (const spec of DEMO_AIRLINES) {
    const id = await upsertAndGetId(airlines, { code: spec.code }, {
      $set: {
        name: spec.name,
        code: spec.code,
        isActive: true,
        baggagePolicy: spec.baggage,
        cancellationTiers: spec.cancellationTiers,
        policyVersion: 1,
      },
    });
    airlineIdByCode.set(spec.code, id);
  }

  /* 4. One hotel per city, three rooms each, all inside the sliding window. */
  const cityById = new Map(DEMO_CITIES.map((city) => [city._id, city]));
  const zoneByCity = new Map(DEMO_AIRPORTS.map((airport) => [airport.cityId, airport.timeZone]));
  const windowFrom = isoDate(at(-30));
  const windowTo = isoDate(at(120));
  const hotelIdByCity = new Map<string, Types.ObjectId>();

  for (const [index, spec] of DEMO_HOTELS.entries()) {
    const city = cityById.get(spec.cityId);
    const timeZone = zoneByCity.get(spec.cityId);
    if (!city || !timeZone) {
      throw new Error(`Demo seed: hotel "${spec.name}" points at an unseeded city.`);
    }

    const hotelId = await upsertAndGetId<HotelRecord>(hotels, { name: spec.name, cityId: spec.cityId }, {
      $set: {
        name: spec.name,
        address: spec.address,
        cityId: spec.cityId,
        countryCode: city.countryCode,
        timeZone,
        description: spec.description,
        photos: hotelPhotos(index),
        starClass: spec.starClass,
        amenities: spec.amenities,
        checkInTime: '15:00',
        checkOutTime: '11:00',
        isActive: true,
        cancellationTiers: HOTEL_CANCELLATION_TIERS,
        policyVersion: 1,
      },
      $setOnInsert: { ratingAvg: 0, ratingCount: 0 },
    });
    if (!hotelIdByCity.has(spec.cityId)) hotelIdByCity.set(spec.cityId, hotelId);

    for (const template of ROOM_TEMPLATES) {
      await upsertDoc(rooms, { hotelId, roomNumber: template.roomNumber }, {
        $set: {
          type: template.type,
          beds: template.beds,
          maxOccupancy: template.maxOccupancy,
          pricePerNightMinor: Math.round(spec.nightlyMinor * template.priceFactor),
          isActive: true,
          availability: [{ from: windowFrom, to: windowTo }],
          blocked: [],
        },
        $setOnInsert: { everReserved: false, lockVersion: 0 },
      });
    }
  }

  /* 5. The four demo accounts, with the two moderator bindings. */
  const firstCairoHotelId = hotelIdByCity.get('cairo');
  const egyptAirId = airlineIdByCode.get('MS');
  if (!firstCairoHotelId || !egyptAirId) {
    throw new Error('Demo seed: the Cairo hotel or EgyptAir row is missing.');
  }

  const bindings: Record<DemoRole, { providerType?: ProviderType; providerId?: Types.ObjectId }> = {
    traveler: {},
    airline_moderator: { providerType: 'airline', providerId: egyptAirId },
    hotel_moderator: { providerType: 'hotel', providerId: firstCairoHotelId },
    admin: {},
  };
  const userIdByRole = new Map<DemoRole, Types.ObjectId>();
  for (const role of DEMO_ROLES) {
    const id = await ensureDemoUser(users, DEMO_ACCOUNTS[role], currency, now, bindings[role], logger);
    userIdByRole.set(role, id);
  }
  const travelerId = userIdByRole.get('traveler');
  if (!travelerId) throw new Error('Demo seed: the demo traveller was not created.');

  /* 6. Sixty-four scheduled flights, +2d to +90d, deterministic ids. */
  const airportById = new Map(DEMO_AIRPORTS.map((airport) => [airport._id, airport]));
  for (const [index, spec] of DEMO_FLIGHTS.entries()) {
    const origin = airportById.get(spec.from);
    const destination = airportById.get(spec.to);
    const airlineId = airlineIdByCode.get(spec.airlineCode);
    if (!origin || !destination || !airlineId) {
      throw new Error(`Demo seed: flight ${spec.flightNumber} references an unseeded row.`);
    }

    const departureLocalDate = timezone.dateInZone(at(spec.daysAhead), origin.timeZone);
    const departureUtc = timezone.fromLocalDateTime(
      `${departureLocalDate}T${spec.departLocal}`,
      origin.timeZone,
    );
    const arrivalUtc = new Date(departureUtc.getTime() + spec.durationMin * 60_000);

    await upsertDoc(flights, { _id: flightIdFor(spec.flightNumber) }, {
      $set: {
        airlineId,
        flightNumber: spec.flightNumber,
        departureAirportId: origin._id,
        arrivalAirportId: destination._id,
        departureUtc,
        departureLocalDate,
        arrivalUtc,
        durationMin: spec.durationMin,
        status: 'scheduled',
        cabins: cabinsFor(spec, index),
      },
    });
  }

  /* Stale demo flights (a number dropped from the list, or a pre-deterministic
     row) go only when no booking still points at them. */
  const referencedFlightIds = new Set(
    ((await flightBookings.distinct('segments.flightId')) as unknown[]).map((id) => String(id)),
  );
  const staleRows = (await flights
    .find({
      flightNumber: { $in: DEMO_FLIGHTS.map((flight) => flight.flightNumber) },
      _id: { $nin: DEMO_FLIGHTS.map((flight) => flightIdFor(flight.flightNumber)) },
    })
    .select('_id')
    .lean()
    .exec()) as Array<{ _id: Types.ObjectId }>;
  const staleFlightIds = staleRows
    .map((row) => row._id)
    .filter((id) => !referencedFlightIds.has(String(id)));
  if (staleFlightIds.length > 0) {
    await seats.deleteMany({ flightId: { $in: staleFlightIds } });
    await flights.deleteMany({ _id: { $in: staleFlightIds } });
    logger.log(`Removed ${staleFlightIds.length} stale demo flight(s).`);
  }

  /* 7. Six public plans, owned by the demo traveller. */
  const itineraryIdByTitle = new Map<string, Types.ObjectId>();
  for (const spec of DEMO_ITINERARIES) {
    const days = spec.days.map((day, index) => ({
      _id: new Types.ObjectId(),
      order: index + 1,
      cityId: day.cityId,
      notes: day.notes,
      activities: day.activities.map((activity) => ({
        _id: new Types.ObjectId(),
        ...activity,
        images: [],
      })),
      budgets: day.budgets.map((budget) => ({ _id: new Types.ObjectId(), ...budget })),
      linkedBookings: [],
    }));
    const transportCosts = spec.transport.map((leg) => {
      const day = days[leg.dayIndex];
      if (!day) throw new Error(`Demo seed: "${spec.title}" has a transport leg off the plan.`);
      return {
        _id: new Types.ObjectId(),
        mode: leg.mode,
        fromCityId: leg.fromCityId,
        toCityId: leg.toCityId,
        amountMinor: leg.amountMinor,
        currency: leg.currency,
        dayId: day._id,
      };
    });

    const id = await upsertAndGetId(itineraries, { userId: travelerId, title: spec.title }, {
      $set: {
        countries: spec.countries,
        startDate: isoDate(at(spec.startDayOffset)),
        visibility: 'public',
        version: 1,
        days,
        transportCosts,
        isHidden: false,
      },
    });
    itineraryIdByTitle.set(spec.title, id);
  }

  /* 8. Eight published stories with their comments and likes, counts in step. */
  for (const spec of DEMO_POSTS) {
    const linkedItinerary = spec.itineraryTitle
      ? itineraryIdByTitle.get(spec.itineraryTitle)
      : undefined;
    const likeCount = spec.likes.length;
    const commentCount = spec.comments.length;

    const postId = await upsertAndGetId(posts, { authorId: travelerId, title: spec.title }, {
      $set: {
        body: spec.body,
        tags: spec.tags,
        images: [],
        status: 'published',
        likeCount,
        commentCount,
        score: likeCount + commentCount,
        isHidden: false,
        ...(linkedItinerary ? { itineraryId: linkedItinerary } : {}),
      },
    });

    for (const comment of spec.comments) {
      const authorId = userIdByRole.get(comment.author);
      if (!authorId) continue;
      await upsertDoc(comments, { postId, authorId, body: comment.body }, {
        $set: { isHidden: false },
      });
    }
    for (const role of spec.likes) {
      const userId = userIdByRole.get(role);
      if (!userId) continue;
      await upsertDoc(likes, { postId, userId }, { $setOnInsert: { postId, userId } });
    }
  }

  /* 9. The traveller's confirmed flight, +14d, paid and seated. */
  const bookingFlightSpec = DEMO_FLIGHTS.find(
    (flight) => flight.flightNumber === DEMO_FLIGHT_BOOKING_NUMBER,
  );
  const bookingAirlineSpec = DEMO_AIRLINES.find(
    (airline) => airline.code === bookingFlightSpec?.airlineCode,
  );
  if (!bookingFlightSpec || !bookingAirlineSpec) {
    throw new Error('Demo seed: the demo flight booking has no matching flight spec.');
  }

  const bookingFlightId = flightIdFor(DEMO_FLIGHT_BOOKING_NUMBER);
  const bookingFlight = (await flights.findOne({ _id: bookingFlightId }).lean().exec()) as {
    _id: Types.ObjectId;
    departureUtc: Date;
    arrivalUtc: Date;
    cabins: Array<{
      _id: Types.ObjectId;
      cabinClass: CabinClass;
      priceMinor: number;
      freeBags: number;
      maxBagKg: number;
    }>;
  } | null;
  const economyCabin = bookingFlight?.cabins.find((cabin) => cabin.cabinClass === 'economy');
  if (!bookingFlight || !economyCabin) {
    throw new Error('Demo seed: the booked flight has no economy cabin.');
  }

  const flightBookedAt = at(13);
  const flightBookingId = await upsertAndGetId(
    flightBookings,
    { reference: FLIGHT_BOOKING_REFERENCE },
    {
      $set: {
        userId: travelerId,
        type: 'one_way',
        segments: [
          {
            flightId: bookingFlight._id,
            cabinId: economyCabin._id,
            cabinClass: 'economy',
            departureUtc: bookingFlight.departureUtc,
            arrivalUtc: bookingFlight.arrivalUtc,
            priceMinor: economyCabin.priceMinor,
            baggage: {
              freeBags: economyCabin.freeBags,
              maxBagKg: economyCabin.maxBagKg,
              extraBagPriceMinor: bookingAirlineSpec.baggage.extraBagPriceMinor,
              maxExtraBags: bookingAirlineSpec.baggage.maxExtraBags,
            },
          },
        ],
        passengers: [
          {
            name: DEMO_ACCOUNTS.traveler.name,
            dob: '1994-06-12',
            passengerType: 'adult',
            passportNo: 'A12345678',
            extraBags: [],
            feeMinor: 0,
            seatNo: '12A',
          },
        ],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
        totalMinor: economyCabin.priceMinor,
        status: 'confirmed',
        holdExpiresAt: flightBookedAt,
        held: false,
        heldSeats: [],
        policySnapshot: {
          policyVersion: 1,
          cancellationTiers: bookingAirlineSpec.cancellationTiers,
        },
        policyAcceptedAt: flightBookedAt,
        changeHistory: [],
      },
    },
  );

  const flightPaymentId = await upsertAndGetId(
    payments,
    { bookingType: 'flight', bookingId: flightBookingId, purpose: 'booking' },
    {
      $set: {
        userId: travelerId,
        amountMinor: economyCabin.priceMinor,
        currency,
        stripePaymentIntentId: 'pi_demo_fl_0001',
        status: 'succeeded',
      },
      $setOnInsert: { createdAt: flightBookedAt },
    },
  );
  await upsertDoc(flightBookings, { _id: flightBookingId }, { $set: { paymentId: flightPaymentId } });
  await upsertDoc(
    seats,
    { flightId: bookingFlight._id, cabinId: economyCabin._id, seatNo: '12A' },
    { $set: { bookingId: flightBookingId, passengerIndex: 0 } },
  );

  /* 10. Two hotel stays: one confirmed at +14d, one completed at -14d. */
  const cairoZone = zoneByCity.get('cairo');
  const luxorHotelId = hotelIdByCity.get('luxor');
  const luxorZone = zoneByCity.get('luxor');
  if (!cairoZone || !luxorHotelId || !luxorZone) {
    throw new Error('Demo seed: the Cairo or Luxor stay has no hotel to sit on.');
  }

  async function roomFor(hotelId: Types.ObjectId, roomNumber: string) {
    const room = (await rooms.findOne({ hotelId, roomNumber }).lean().exec()) as {
      _id: Types.ObjectId;
      roomNumber: string;
      pricePerNightMinor: number;
    } | null;
    if (!room) throw new Error(`Demo seed: room ${roomNumber} is missing.`);
    return room;
  }

  async function seedStay(params: {
    reference: string;
    hotelId: Types.ObjectId;
    timeZone: string;
    roomNumber: string;
    fromDay: number;
    nights: number;
    status: 'confirmed' | 'completed';
    paymentIntentId: string;
  }): Promise<Types.ObjectId> {
    const room = await roomFor(params.hotelId, params.roomNumber);
    const checkIn = timezone.dateInZone(at(params.fromDay), params.timeZone);
    const checkOut = timezone.dateInZone(at(params.fromDay + params.nights), params.timeZone);
    const nights = expandNights(checkIn, checkOut);
    const subtotalMinor = nights.length * room.pricePerNightMinor;
    const bookedAt = at(params.fromDay - 21);

    const bookingId = await upsertAndGetId(hotelBookings, { reference: params.reference }, {
      $set: {
        userId: travelerId,
        hotelId: params.hotelId,
        rooms: [
          {
            roomId: room._id,
            roomNumber: room.roomNumber,
            pricePerNightMinor: room.pricePerNightMinor,
            nights: nights.length,
            guests: { adults: 2, children: 0 },
            subtotalMinor,
          },
        ],
        checkIn,
        checkOut,
        totalMinor: subtotalMinor,
        status: params.status,
        holdExpiresAt: bookedAt,
        policySnapshot: {
          policyVersion: 1,
          cancellationTiers: HOTEL_CANCELLATION_TIERS,
          checkInTime: '15:00',
          checkOutTime: '11:00',
        },
        policyAcceptedAt: bookedAt,
        ...(params.status === 'completed' && {
          completedAt: timezone.fromLocalDateTime(`${checkOut}T11:00`, params.timeZone),
        }),
      },
    });

    // A stay that moved with `now` must not leave last run's nights behind.
    await roomNights.deleteMany({ bookingId, date: { $nin: nights } });
    for (const date of nights) {
      await upsertDoc(roomNights, { roomId: room._id, date }, {
        $set: { hotelId: params.hotelId, bookingId, state: 'booked' },
        $unset: { expiresAt: '' },
      });
    }
    await upsertDoc(rooms, { _id: room._id }, { $set: { everReserved: true } });

    const paymentId = await upsertAndGetId(
      payments,
      { bookingType: 'hotel', bookingId, purpose: 'booking' },
      {
        $set: {
          userId: travelerId,
          amountMinor: subtotalMinor,
          currency,
          stripePaymentIntentId: params.paymentIntentId,
          status: 'succeeded',
        },
        $setOnInsert: { createdAt: bookedAt },
      },
    );
    await upsertDoc(hotelBookings, { _id: bookingId }, { $set: { paymentId } });
    return bookingId;
  }

  await seedStay({
    reference: UPCOMING_HOTEL_REFERENCE,
    hotelId: firstCairoHotelId,
    timeZone: cairoZone,
    roomNumber: '201',
    fromDay: 14,
    nights: 3,
    status: 'confirmed',
    paymentIntentId: 'pi_demo_ht_0001',
  });

  const completedStayId = await seedStay({
    reference: COMPLETED_HOTEL_REFERENCE,
    hotelId: luxorHotelId,
    timeZone: luxorZone,
    roomNumber: '101',
    fromDay: -14,
    nights: 3,
    status: 'completed',
    paymentIntentId: 'pi_demo_ht_0002',
  });

  /* 11. One review on the completed stay, with the hotel's rating recalculated. */
  await upsertDoc(reviews, { bookingId: completedStayId }, {
    $set: {
      hotelId: luxorHotelId,
      bookingId: completedStayId,
      userId: travelerId,
      rating: 5,
      comment: 'Quiet room, a view of the Theban hills and staff who booked the west bank taxi for 6am.',
      isHidden: false,
    },
  });
  await recalculateHotelRating(reviews, hotels, luxorHotelId, null);

  /* 12. Three hotel favourites for the demo traveller. */
  const favouriteCityIds = ['london', 'tokyo', 'paris'];
  for (const cityId of favouriteCityIds) {
    const hotelId = hotelIdByCity.get(cityId);
    if (!hotelId) continue;
    await upsertDoc(favourites, { userId: travelerId, targetType: 'hotel', targetId: hotelId }, {
      $setOnInsert: { userId: travelerId, targetType: 'hotel', targetId: hotelId },
    });
  }

  const counts: DemoSeedCounts = {
    countries: await countries.countDocuments(),
    cities: await cities.countDocuments(),
    airports: await airports.countDocuments(),
    attractions: await attractions.countDocuments(),
    exchangeRates: await exchangeRates.countDocuments(),
    airlines: await airlines.countDocuments(),
    flights: await flights.countDocuments(),
    seats: await seats.countDocuments(),
    hotels: await hotels.countDocuments(),
    rooms: await rooms.countDocuments(),
    users: await users.countDocuments(),
    itineraries: await itineraries.countDocuments(),
    posts: await posts.countDocuments(),
    comments: await comments.countDocuments(),
    likes: await likes.countDocuments(),
    flightBookings: await flightBookings.countDocuments(),
    hotelBookings: await hotelBookings.countDocuments(),
    roomNights: await roomNights.countDocuments(),
    payments: await payments.countDocuments(),
    reviews: await reviews.countDocuments(),
    favourites: await favourites.countDocuments(),
  };

  logger.log(
    `Demo dataset ready: ${counts.flights} flights, ${counts.hotels} hotels, ` +
      `${counts.rooms} rooms, ${counts.itineraries} public plans, ${counts.posts} stories.`,
  );

  return { now, platformCurrency: currency, staleFlightsRemoved: staleFlightIds.length, counts };
}

/* ------------------------------------------------------------------ */
/* CLI: `npm run seed:demo`                                            */
/* ------------------------------------------------------------------ */

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env', validate: validateEnv }),
    MongooseModule.forRootAsync({ inject: [ConfigService], useFactory: mongooseOptions }),
  ],
})
class DemoSeedModule {}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(DemoSeedModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const connection = app.get<Connection>(getConnectionToken());
    const config = app.get(ConfigService);
    await runDemoSeed(connection, { platformCurrency: platformCurrency(config) });
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    // Never print the URI or a password: an Atlas error already names the host.
    console.error(`Demo seed failed: ${error.message}`);
    process.exit(1);
  });
}





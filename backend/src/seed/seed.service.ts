import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { hash as hashPassword } from '@node-rs/argon2';
import { randomBytes } from 'crypto';
import { readFile } from 'fs/promises';
import { Connection, Model } from 'mongoose';
import { resolve } from 'path';
import { PASSWORD_MESSAGE, passwordMeetsRule } from '../common/security/password.rules';
import { TimezoneService } from '../common/timezone/timezone.service';
import { Airline, Flight } from '../database/schemas/flight-catalog.schema';
import { Hotel, Room } from '../database/schemas/hotel-catalog.schema';
import {
  Airport,
  Attraction,
  City,
  Country,
} from '../database/schemas/reference.schemas';
import { User, UserDocument } from '../database/schemas/user.schema';
import { seedHotelBookingsDemo } from '../hotel-bookings/seed/hotel-bookings.seed';
import { seedFlagshipItinerary } from '../itineraries/seed/itineraries.seed';
import { pickHotelTimeZone } from '../modules/hotels/hotel-time-zone';

const DATA_DIR = resolve(process.cwd(), 'seed', 'data');

/** The demo carrier P4 searches against; one row, keyed by its IATA code. */
const DEMO_AIRLINE = {
  name: 'EgyptAir',
  code: 'MS',
  isActive: true,
  baggagePolicy: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 2500, maxExtraBags: 2 },
  cancellationTiers: [
    { daysBefore: 14, refundPercent: 100 },
    { daysBefore: 7, refundPercent: 75 },
    { daysBefore: 2, refundPercent: 25 },
  ],
};

/**
 * P5's demo hotel: Cairo, a complete policy and four rooms open for a year, so hotel
 * search, the booking vertical and the review demo have something to work on. The
 * moderator is bound to it by `providerType` and `providerId` (ADR-0003).
 */
const DEMO_HOTEL = {
  name: 'Nile View Hotel',
  address: '12 Corniche El Nil, Garden City',
  cityId: 'cairo',
  countryCode: 'EG',
  description: 'Rooms facing the river, five minutes from Tahrir Square.',
  starClass: 4,
  amenities: ['Wi-Fi', 'Pool', 'Breakfast'],
  checkInTime: '14:00',
  checkOutTime: '12:00',
  cancellationTiers: [
    { daysBefore: 14, refundPercent: 100 },
    { daysBefore: 7, refundPercent: 50 },
    { daysBefore: 1, refundPercent: 0 },
  ],
};
const DEMO_HOTEL_ROOMS = [
  { roomNumber: '101', type: 'Standard', beds: 1, maxOccupancy: 2, pricePerNightMinor: 8_000 },
  { roomNumber: '102', type: 'Standard', beds: 2, maxOccupancy: 3, pricePerNightMinor: 9_500 },
  { roomNumber: '201', type: 'Deluxe river view', beds: 2, maxOccupancy: 3, pricePerNightMinor: 14_000 },
  { roomNumber: '301', type: 'Suite', beds: 3, maxOccupancy: 5, pricePerNightMinor: 26_000 },
] as const;
const DEMO_HOTEL_MODERATOR_EMAIL = 'hotel.moderator@travel.local';

/**
 * F37: one demo service per Direct Route Board corridor, so every board link
 * lands on a real scheduled flight. The +14 day rows match the date the home
 * quick search and the route board default to. `arrivalDayOffset` keeps long
 * haul (LHR -> HND) arrival after departure.
 */
const DEMO_CORRIDORS = [
  {
    from: 'CAI',
    to: 'JFK',
    flights: [
      { flightNumber: 'MS801', daysAhead: 2, arrivalDayOffset: 0 },
      { flightNumber: 'MS802', daysAhead: 3, arrivalDayOffset: 0 },
      { flightNumber: 'MS811', daysAhead: 14, arrivalDayOffset: 0 },
    ],
  },
  {
    from: 'CAI',
    to: 'LHR',
    flights: [{ flightNumber: 'MS812', daysAhead: 14, arrivalDayOffset: 0 }],
  },
  {
    from: 'LHR',
    to: 'HND',
    flights: [{ flightNumber: 'MS813', daysAhead: 14, arrivalDayOffset: 1 }],
  },
  {
    from: 'CDG',
    to: 'DXB',
    flights: [{ flightNumber: 'MS814', daysAhead: 14, arrivalDayOffset: 0 }],
  },
] as const;

/**
 * `npm run seed` - idempotent (PLAN.md section 3).
 * Seeded here: the four reference collections, the admin from SEED_ADMIN_*, and
 * P3's demo airline and flights. Other lanes extend this module with their own
 * demo rows (hotel, moderator, payments) and keep the same upsert-by-key rule.
 */
@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel('Country') private readonly countries: Model<Country>,
    @InjectModel('City') private readonly cities: Model<City>,
    @InjectModel('Airport') private readonly airports: Model<Airport>,
    @InjectModel('Attraction') private readonly attractions: Model<Attraction>,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel('Airline') private readonly airlines: Model<Airline>,
    @InjectModel('Flight') private readonly flights: Model<Flight>,
    @InjectModel('Hotel') private readonly hotels: Model<Hotel>,
    @InjectModel('Room') private readonly rooms: Model<Room>,
    private readonly timezone: TimezoneService,
    private readonly config: ConfigService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async run(options: { resetAdmin?: boolean } = {}): Promise<void> {
    const countryRows = await this.readCsv('Countries.csv');
    const cityRows = await this.readCsv('Cities.csv');
    const airportRows = await this.readCsv('Airports.csv');
    const attractionRows = await this.readCsv('Attractions.csv');

    await this.upsertReference(this.countries, countryRows.map(toCountry), 'countries');
    await this.upsertReference(this.cities, cityRows.map(toCity), 'cities');
    await this.upsertReference(this.airports, airportRows.map(toAirport), 'airports');
    await this.upsertReference(this.attractions, attractionRows.map(toAttraction), 'attractions');

    const supported = [...new Set(countryRows.map((row) => row.currency?.toUpperCase()).filter(Boolean))].sort();
    this.logger.log(`Supported currencies: ${supported.join(', ')}`);

    const platformCurrency = (this.config.get<string>('PLATFORM_CURRENCY') ?? 'USD').toUpperCase();
    if (!supported.includes(platformCurrency)) {
      throw new Error(
        `PLATFORM_CURRENCY=${platformCurrency} is not in Countries.csv (${supported.join(', ')}).`,
      );
    }

    await this.seedAdmin(Boolean(options.resetAdmin));
    await this.seedFlightCatalog();
    await this.seedHotelCatalog();
    // P6's demo bookings sit on the hotel and rooms seeded just above (HTL-20, HTL-23, HTL-24).
    await seedHotelBookingsDemo(this.connection);
    // F38: the flagship public plan links one of those Confirmed bookings (ITN-27).
    await seedFlagshipItinerary(this.connection, platformCurrency);
  }

  /**
   * P3's demo inventory, extended (F37) to every corridor on the home route
   * board. Cabin counters start at capacity; a test that needs a full cabin
   * fills it through a hold, which keeps `available + held <= capacity` true
   * instead of seeding a fake counter.
   *
   * Idempotent: the airline is keyed by code, each flight by airline and
   * number. A second run inserts nothing.
   */
  private async seedFlightCatalog(): Promise<void> {
    const airline = await this.airlines.findOneAndUpdate(
      { code: DEMO_AIRLINE.code },
      {
        $setOnInsert: {
          ...DEMO_AIRLINE,
          policyVersion: 1,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).exec();
    if (!airline) return;

    const codes = [...new Set(DEMO_CORRIDORS.flatMap((corridor) => [corridor.from, corridor.to]))];
    const rows = await this.airports.find({ _id: { $in: codes } }).lean().exec();
    const byCode = new Map(rows.map((row) => [row._id, row]));
    const missing = codes.filter((code) => !byCode.has(code));
    if (missing.length > 0) {
      this.logger.warn(`Seed airports ${missing.join('/')} are missing; skipped the demo flights.`);
      return;
    }

    let inserted = 0;
    let total = 0;
    for (const corridor of DEMO_CORRIDORS) {
      const origin = byCode.get(corridor.from)!;
      const destination = byCode.get(corridor.to)!;
      for (const { flightNumber, daysAhead, arrivalDayOffset } of corridor.flights) {
        total += 1;
        if (await this.flights.exists({ airlineId: airline._id, flightNumber })) continue;

        const departureDate = new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
        const arrivalDate = new Date(
          Date.now() + (daysAhead + arrivalDayOffset) * 86_400_000,
        ).toISOString().slice(0, 10);
        // Zones come from the seeded airport rows, never from a hard-coded offset.
        const departureUtc = this.timezone.fromLocalDateTime(`${departureDate}T10:00`, origin.timeZone);
        const arrivalUtc = this.timezone.fromLocalDateTime(`${arrivalDate}T14:00`, destination.timeZone);

        await this.flights.create({
          airlineId: airline._id,
          flightNumber,
          departureAirportId: origin._id,
          arrivalAirportId: destination._id,
          departureUtc,
          departureLocalDate: departureDate,
          arrivalUtc,
          durationMin: Math.round((arrivalUtc.getTime() - departureUtc.getTime()) / 60_000),
          status: 'scheduled',
          cabins: [
            {
              cabinClass: 'economy',
              capacity: 180,
              available: 180,
              held: 0,
              priceMinor: 450_000,
              freeBags: 1,
              maxBagKg: 23,
            },
            {
              cabinClass: 'business',
              capacity: 20,
              available: 20,
              held: 0,
              priceMinor: 900_000,
              freeBags: 2,
              maxBagKg: 32,
            },
          ],
        });
        inserted += 1;
      }
    }

    this.logger.log(
      `Flights: ${total} demo rows (${inserted} inserted, ${total - inserted} already present).`,
    );
  }

  /**
   * P5's demo hotel, its rooms and its moderator. Idempotent: the hotel is keyed by name
   * and city, each room by hotel and number, the moderator by email, and nothing that
   * exists is overwritten, so a second run (or a run on the shared database by another
   * member) changes nothing. The moderator password is generated once and printed once.
   */
  private async seedHotelCatalog(): Promise<void> {
    const city = await this.cities.findById(DEMO_HOTEL.cityId).lean().exec();
    if (!city) {
      this.logger.warn('Seed city "cairo" is missing; skipped the demo hotel.');
      return;
    }
    const [cityAirports, countryAirports] = await Promise.all([
      this.airports.find({ cityId: DEMO_HOTEL.cityId }).select('_id timeZone').lean().exec(),
      this.airports.find({ countryCode: DEMO_HOTEL.countryCode }).select('_id timeZone').lean().exec(),
    ]);

    const hotel = await this.hotels
      .findOneAndUpdate(
        { name: DEMO_HOTEL.name, cityId: DEMO_HOTEL.cityId },
        {
          $setOnInsert: {
            ...DEMO_HOTEL,
            timeZone: pickHotelTimeZone(cityAirports, countryAirports),
            photos: [],
            isActive: true,
            ratingAvg: 0,
            ratingCount: 0,
            policyVersion: 2, // the tiers and times above count as one policy write
          },
        },
        { upsert: true, new: true },
      )
      .exec();
    if (!hotel) return;

    const today = Date.now();
    const window = {
      from: new Date(today - 30 * 86_400_000).toISOString().slice(0, 10),
      to: new Date(today + 365 * 86_400_000).toISOString().slice(0, 10),
    };
    let insertedRooms = 0;
    for (const room of DEMO_HOTEL_ROOMS) {
      const result = await this.rooms
        .updateOne(
          { hotelId: hotel._id, roomNumber: room.roomNumber },
          {
            $setOnInsert: { ...room, isActive: true, availability: [window], blocked: [], everReserved: false },
          },
          { upsert: true },
        )
        .exec();
      if (result.upsertedCount > 0) insertedRooms += 1;
    }

    const existing = await this.users.findOne({ email: DEMO_HOTEL_MODERATOR_EMAIL }).exec();
    if (existing) {
      this.logger.log(
        `Hotel: "${hotel.name}" (id ${hotel._id}), ${insertedRooms} rooms inserted; moderator ${DEMO_HOTEL_MODERATOR_EMAIL} already exists.`,
      );
      return;
    }

    const password = `Hotel-${randomBytes(6).toString('hex')}9`;
    const now = new Date();
    await this.users.create({
      name: 'Nile View Moderator',
      email: DEMO_HOTEL_MODERATOR_EMAIL,
      passwordHash: await hashPassword(password),
      preferredCurrency: (this.config.get<string>('PLATFORM_CURRENCY') ?? 'USD').toUpperCase(),
      role: 'moderator',
      providerType: 'hotel',
      providerId: hotel._id,
      status: 'active',
      mustChangePassword: false,
      consentAcceptedAt: now,
      emailVerifiedAt: now,
      failedLoginAttempts: 0,
    });
    this.logger.log(
      `Hotel: "${hotel.name}" (id ${hotel._id}), ${insertedRooms} rooms inserted. Created moderator ${DEMO_HOTEL_MODERATOR_EMAIL} with password ${password} (shown once).`,
    );
  }

  private async seedAdmin(resetAdmin: boolean): Promise<void> {
    const email = (this.config.get<string>('SEED_ADMIN_EMAIL') ?? '').trim().toLowerCase();
    const password = this.config.get<string>('SEED_ADMIN_PASSWORD') ?? '';

    if (!email || !password) {
      throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required to seed the admin account.');
    }
    if (!passwordMeetsRule(password)) {
      throw new Error(`SEED_ADMIN_PASSWORD does not meet the password rule: ${PASSWORD_MESSAGE}`);
    }

    const existing = await this.users.findOne({ email }).exec();
    if (existing) {
      if (!resetAdmin) {
        this.logger.log(`Admin ${email} already exists (id ${existing._id}); left unchanged.`);
        return;
      }
      await this.users
        .updateOne(
          { _id: existing._id },
          {
            $set: {
              passwordHash: await hashPassword(password),
              status: 'active',
              mustChangePassword: false,
              failedLoginAttempts: 0,
            },
            $unset: { lockedUntil: '' },
          },
        )
        .exec();
      this.logger.log(`Updated password for existing admin ${email} (id ${existing._id}).`);
      return;
    }

    const now = new Date();
    await this.users.create({
      name: 'Platform Administrator',
      email,
      passwordHash: await hashPassword(password),
      preferredCurrency: (this.config.get<string>('PLATFORM_CURRENCY') ?? 'USD').toUpperCase(),
      role: 'admin',
      status: 'active',
      mustChangePassword: false,
      consentAcceptedAt: now,
      emailVerifiedAt: now,
      failedLoginAttempts: 0,
    });
    this.logger.log(`Created admin ${email} (password from SEED_ADMIN_PASSWORD).`);
  }

  private async upsertReference<T extends { _id: string }>(
    model: Model<T>,
    rows: T[],
    label: string,
  ): Promise<void> {
    let inserted = 0;
    let updated = 0;

    for (const row of rows) {
      const result = await model
        .updateOne({ _id: row._id }, { $set: row }, { upsert: true })
        .exec();
      if (result.upsertedCount > 0) inserted += 1;
      else updated += 1;
    }

    this.logger.log(`${label}: ${rows.length} rows (${inserted} inserted, ${updated} updated).`);
  }

  private async readCsv(fileName: string): Promise<Record<string, string>[]> {
    const text = await readFile(resolve(DATA_DIR, fileName), 'utf8');
    return parseCsv(text);
  }
}

function toCountry(row: Record<string, string>): Country {
  return { _id: row.code, name: row.name, currency: row.currency.toUpperCase() };
}

function toCity(row: Record<string, string>): City {
  return { _id: row.city_id, name: row.name, countryCode: row.country_code };
}

function toAirport(row: Record<string, string>): Airport {
  return {
    _id: row.iata_code,
    name: row.name,
    // Airports.csv uses "Luxor" while Cities.csv uses "luxor"; the reference
    // keys are case-folded so LXR links cleanly to its city record.
    cityId: row.city_id.toLowerCase(),
    countryCode: row.country_code,
    timeZone: row.time_zone,
  };
}

function toAttraction(row: Record<string, string>): Attraction {
  return { _id: row.attraction_id, name: row.name, cityId: row.city_id.toLowerCase() };
}

/**
 * UTF-8 with BOM and CRLF, quoted fields, and non-ASCII names (Römerberg).
 */
export function parseCsv(text: string): Record<string, string>[] {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    if (inQuotes) {
      if (char === '"') {
        if (clean[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const nonEmpty = rows.filter((line) => line.some((value) => value.trim() !== ''));
  const [header, ...body] = nonEmpty;
  if (!header) return [];

  const columns = header.map((column, index) => (index === 0 ? column.replace(/^\uFEFF/, '') : column).trim());
  return body.map((line) =>
    Object.fromEntries(columns.map((column, index) => [column, (line[index] ?? '').trim()])),
  );
}
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { hash as hashPassword } from '@node-rs/argon2';
import { readFile } from 'fs/promises';
import { Model } from 'mongoose';
import { resolve } from 'path';
import { PASSWORD_MESSAGE, passwordMeetsRule } from '../common/security/password.rules';
import { TimezoneService } from '../common/timezone/timezone.service';
import { Airline, Flight } from '../database/schemas/flight-catalog.schema';
import {
  Airport,
  Attraction,
  City,
  Country,
} from '../database/schemas/reference.schemas';
import { User, UserDocument } from '../database/schemas/user.schema';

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

/** Departure day offsets kept short so a seed run always yields upcoming flights. */
const DEMO_FLIGHTS = [
  { flightNumber: 'MS801', daysAhead: 2 },
  { flightNumber: 'MS802', daysAhead: 3 },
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
    private readonly timezone: TimezoneService,
    private readonly config: ConfigService,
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
  }

  /**
   * P3's demo inventory so P4 search and hold tests have a real route. Both
   * flights share CAI -> JFK and its cabins, and their counters start at
   * capacity; a test that needs a full cabin fills it through a hold, which
   * keeps `available + held <= capacity` true instead of seeding a fake
   * counter.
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

    const [cairo, newYork] = await Promise.all([
      this.airports.findById('CAI').lean().exec(),
      this.airports.findById('JFK').lean().exec(),
    ]);
    if (!cairo || !newYork) {
      this.logger.warn('Seed airports CAI/JFK are missing; skipped the demo flights.');
      return;
    }

    let inserted = 0;
    for (const { flightNumber, daysAhead } of DEMO_FLIGHTS) {
      if (await this.flights.exists({ airlineId: airline._id, flightNumber })) continue;

      const departureDate = new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
      // Zones come from the seeded airport rows, never from a hard-coded offset.
      const departureUtc = this.timezone.fromLocalDateTime(`${departureDate}T10:00`, cairo.timeZone);
      const arrivalUtc = this.timezone.fromLocalDateTime(`${departureDate}T14:00`, newYork.timeZone);

      await this.flights.create({
        airlineId: airline._id,
        flightNumber,
        departureAirportId: cairo._id,
        arrivalAirportId: newYork._id,
        departureUtc,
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

    this.logger.log(
      `Flights: ${DEMO_FLIGHTS.length} demo rows (${inserted} inserted, ${DEMO_FLIGHTS.length - inserted} already present).`,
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
    cityId: row.city_id,
    countryCode: row.country_code,
    timeZone: row.time_zone,
  };
}

function toAttraction(row: Record<string, string>): Attraction {
  return { _id: row.attraction_id, name: row.name, cityId: row.city_id };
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
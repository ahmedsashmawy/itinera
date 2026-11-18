import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { hash as hashPassword } from '@node-rs/argon2';
import { readFile } from 'fs/promises';
import { Model } from 'mongoose';
import { resolve } from 'path';
import { PASSWORD_MESSAGE, passwordMeetsRule } from '../common/security/password.rules';
import {
  Airport,
  Attraction,
  City,
  Country,
} from '../database/schemas/reference.schemas';
import { User, UserDocument } from '../database/schemas/user.schema';

const DATA_DIR = resolve(process.cwd(), 'seed', 'data');

/**
 * `npm run seed` - idempotent (PLAN.md section 3).
 * Seeded here: the four reference collections and the admin from SEED_ADMIN_*.
 * Other lanes extend this module with their own demo rows (hotel, moderator,
 * flights, payments) and keep the same upsert-by-key rule.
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
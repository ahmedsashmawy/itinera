import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash as hashPassword } from '@node-rs/argon2';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';

import { SessionTokensService } from '../../common/auth/session-tokens.service';
import { hashToken, randomToken } from '../../common/security/tokens';
import { TimezoneService } from '../../common/timezone/timezone.service';
import { pickHotelTimeZone } from '../../modules/hotels/hotel-time-zone';
import { SeedService } from '../seed.service';
import {
  addDays,
  compactDate,
  EVAL_CURRENCY,
  EVAL_EMAILS,
  EVAL_LIVE_AIRLINE,
  EVAL_LIVE_HOTEL,
  EVAL_NEW_MOD_EMAIL,
  EVAL_NEW_MOD_PASSWORD,
  EVAL_PASSWORD,
  EvalArgs,
  EvalStripe,
  evalId,
  evalRef,
  minor,
} from './eval-support';

interface AirportRow {
  _id: string;
  cityId: string;
  timeZone: string;
  countryCode: string;
}

/** Raw documents; eval ids are deterministic 24-hex strings used as _id. */
interface EvalDoc {
  _id: Types.ObjectId | string;
  [key: string]: unknown;
}

interface CabinSpec {
  cabinClass: 'economy' | 'business';
  capacity: number;
  available: number;
  held?: number;
  price: number;
  freeBags: number;
  maxBagKg: number;
}

interface FlightSpec {
  key: string;
  airline: string;
  from: string;
  to: string;
  departDays: number;
  departTime: string;
  arrivalDays: number;
  arrivalTime: string;
  status: 'scheduled' | 'departed';
  cabins: CabinSpec[];
}

interface FlightBookingSpec {
  key: string;
  user: string;
  flight: string;
  cabin: 'economy' | 'business';
  status: 'confirmed' | 'completed' | 'cancelled' | 'expired' | 'pending_payment';
  amount: number;
  createdDaysAgo: number;
  holdFuture?: boolean;
  refund?: number;
  completedDaysAgo?: number;
}

interface HotelBookingSpec {
  key: string;
  user: string;
  hotel: string;
  room: string;
  checkIn: string;
  checkOut: string;
  status: 'confirmed' | 'completed' | 'cancelled' | 'expired';
  amount: number;
  createdDaysAgo: number;
  holdFuture?: boolean;
  refund?: number;
  completedAt?: string;
  withReview?: boolean;
}

/** Re-apply rows that expire on a short clock. */
const TIME_SENSITIVE = ['U4', 'HOLD-F5', 'FB7', 'HB3', 'S1'] as const;

/**
 * Exact byte sizes of the real travel JPEGs committed under `backend/seed/images`
 * and served from `/uploads/seed` (see app.setup.ts). Kept here so the media rows
 * the seed writes agree with the files the static mount returns.
 */
const TIMESTAMPED_COLLECTIONS = new Set([
  'users',
  'airlines',
  'hotels',
  'flights',
  'rooms',
  'itineraries',
  'posts',
  'comments',
  'reviews',
  'flight_bookings',
  'hotel_bookings',
]);

const SEED_IMAGE_BYTES: Record<string, number> = {
  '/uploads/seed/eval-al1-logo.jpg': 17991,
  '/uploads/seed/eval-h1-1.jpg': 26591,
  '/uploads/seed/eval-h1-2.jpg': 223724,
  '/uploads/seed/eval-h1-3.jpg': 201859,
  '/uploads/seed/eval-i2-activity.jpg': 361327,
  '/uploads/seed/eval-p1.jpg': 104805,
  '/uploads/seed/eval-p2-1.jpg': 25020,
  '/uploads/seed/eval-p2-2.jpg': 27783,
};

/**
 * Idempotent evaluation dataset. Every document is keyed by a deterministic
 * ObjectId derived from its Seed List id, so a re-run updates the same rows in
 * place (and restores rows the evaluator changed). All amounts are minor units
 * (100 to the EGP/USD unit) to match the rest of the platform.
 */
@Injectable()
export class EvalSeedService {
  private readonly logger = new Logger('EvalSeed');
  private date = '2026-12-14';
  private currency = EVAL_CURRENCY;
  private stripe!: EvalStripe;
  private airports = new Map<string, AirportRow>();
  private adminIdValue = '';
  private s1Cookies: { access: string; refresh: string } | undefined;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
    private readonly seedService: SeedService,
    private readonly tokens: SessionTokensService,
    private readonly timezone: TimezoneService,
  ) {}

  /** REF + A1 + every Seed List row, then the short-clock rows last. */
  async seed(args: EvalArgs): Promise<void> {
    this.date = args.date;
    this.currency = (this.config.get<string>('PLATFORM_CURRENCY') ?? EVAL_CURRENCY).toUpperCase();
    this.stripe = new EvalStripe(
      this.config.get<string>('STRIPE_SECRET_KEY'),
      args.allowLocalStripe,
      this.date,
    );

    this.logger.log(`Evaluation seed D=${this.date}, currency=${this.currency}, Stripe=${this.stripe.isLocal ? 'synthetic (--allow-local-stripe)' : 'real test mode'}.`);

    // REF (official CSVs) and A1 (SEED_ADMIN_*) share the production seed path.
    await this.seedService.run({ resetAdmin: false });
    await this.loadAirports();
    const adminEmail = (this.config.get<string>('SEED_ADMIN_EMAIL') ?? '').trim().toLowerCase();
    const admin = await this.col('users').findOne({ email: adminEmail });
    this.adminIdValue = String(admin?._id ?? '');

    const providers = await this.seedProviders();
    await this.seedAccounts(providers);
    await this.seedFlights();
    await this.seedFlightBookings();
    await this.seedHotelInventory();
    await this.seedHotelBookings();
    await this.seedItineraries();
    await this.seedContent();
    await this.applyTimeSensitive();
    this.printManifest(providers);
  }

  /**
   * Restore "Yes - restore" rows by re-seeding, delete the two "Yes - remove"
   * live-created entities, then re-apply the short-clock rows. `--reapply-only`
   * skips the full pass so a lock/hold can be refreshed mid-slot.
   */
  async reset(args: EvalArgs): Promise<void> {
    this.date = args.date;
    this.currency = (this.config.get<string>('PLATFORM_CURRENCY') ?? EVAL_CURRENCY).toUpperCase();
    this.stripe = new EvalStripe(
      this.config.get<string>('STRIPE_SECRET_KEY'),
      args.allowLocalStripe,
      this.date,
    );

    if (args.reapplyOnly) {
      this.logger.log(`Re-applying time-sensitive rows only (D=${this.date}): ${TIME_SENSITIVE.join(', ')}.`);
      await this.reapplyTimeSensitive();
      this.logger.log('Re-applied U4, HOLD-F5, FB7, HB3 and S1.');
      return;
    }

    await this.deleteLiveCreated();
    await this.seed({ ...args, reapplyOnly: false });
    this.logger.log('Reset complete: "Yes - restore" rows restored, "Yes - remove" rows deleted, short-clock rows re-applied.');
  }

  private async loadAirports(): Promise<void> {
    this.airports = new Map(
      (await this.col('airports').find({}).toArray()).map((row) => [String(row._id), row as unknown as AirportRow]),
    );
  }

  private col(name: string) {
    return this.connection.collection<EvalDoc>(name);
  }

  /** Deterministic hex ids are stored as ObjectIds so Mongoose can find them. */
  private oid(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  /**
   * Raw collection upserts bypass Mongoose timestamps. Guarantee the fields for
   * every timestamped collection so no seeded row can produce an invalid date
   * in toUserProfile()/authors (the P0 login and /authors/[id] 500s).
   */
  private put(name: string, id: string, doc: Record<string, unknown>): Promise<unknown> {
    if (TIMESTAMPED_COLLECTIONS.has(name)) {
      doc = { createdAt: this.created(30), updatedAt: new Date(), ...doc };
    }
    return this.col(name).updateOne({ _id: this.oid(id) }, { $set: doc }, { upsert: true });
  }

  private created(daysAgo: number): Date {
    return new Date(Date.now() - daysAgo * 86_400_000);
  }

  // ---------------------------------------------------------------- providers

  private async seedProviders(): Promise<Record<string, string>> {
    const ids: Record<string, string> = {
      AL1: evalId('AL1'),
      AL2: evalId('AL2'),
      AL4: evalId('AL4'),
      H1: evalId('H1'),
      H2: evalId('H2'),
      H4: evalId('H4'),
    };
    const airlineTiers = [
      { daysBefore: 7, refundPercent: 100 },
      { daysBefore: 3, refundPercent: 50 },
      { daysBefore: 1, refundPercent: 20 },
    ];
    const baggage = { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: minor(200), maxExtraBags: 2 };

    const airlines = [
      {
        id: ids.AL1,
        name: 'Eval Airline One',
        code: 'EV1',
        logoUrl: '/uploads/seed/eval-al1-logo.jpg',
        baggagePolicy: baggage,
      },
      { id: ids.AL2, name: 'Eval Airline Two', code: 'EV2', baggagePolicy: baggage },
      { id: ids.AL4, name: 'Eval Airline Four', code: 'EV4', baggagePolicy: baggage },
    ];
    for (const airline of airlines) {
      await this.put('airlines', airline.id, {
        ...airline,
        isActive: true,
        cancellationTiers: airlineTiers,
        policyVersion: 1,
        createdAt: this.created(30),
        updatedAt: new Date(),
      });
    }
    await this.put('media', evalId('MEDIA:AL1'), {
      ownerType: 'airline',
      ownerId: ids.AL1,
      url: '/uploads/seed/eval-al1-logo.jpg',
      mime: 'image/jpeg',
      sizeBytes: SEED_IMAGE_BYTES['/uploads/seed/eval-al1-logo.jpg'],
      createdAt: this.created(30),
    });

    const zoneFor = (cityId: string, countryCode: string): string => {
      const rows = [...this.airports.values()];
      return pickHotelTimeZone(
        rows.filter((row) => row.cityId === cityId),
        rows.filter((row) => row.countryCode === countryCode),
      );
    };

    const hotels = [
      {
        key: 'H1',
        name: 'Eval Nile Hotel',
        address: '1 Nile Corniche, Garden City, Cairo',
        cityId: 'cairo',
        starClass: 5,
        photos: [
          '/uploads/seed/eval-h1-1.jpg',
          '/uploads/seed/eval-h1-2.jpg',
          '/uploads/seed/eval-h1-3.jpg',
        ],
      },
      {
        key: 'H2',
        name: 'Eval Quiet Hotel',
        address: '22 Tahrir Square, Cairo',
        cityId: 'cairo',
        starClass: 3,
        photos: [],
      },
      {
        key: 'H4',
        name: 'Eval Luxor Hotel',
        address: '5 East Bank, Luxor',
        cityId: 'luxor',
        starClass: 4,
        photos: [],
      },
    ];
    for (const hotel of hotels) {
      await this.put('hotels', ids[hotel.key], {
        name: hotel.name,
        address: hotel.address,
        cityId: hotel.cityId,
        countryCode: 'EG',
        timeZone: zoneFor(hotel.cityId, 'EG'),
        description: `Evaluation hotel ${hotel.key}.`,
        photos: hotel.photos,
        starClass: hotel.starClass,
        amenities: ['Wi-Fi', 'Pool', 'Breakfast', 'Air conditioning'],
        checkInTime: '14:00',
        checkOutTime: '12:00',
        isActive: true,
        ratingAvg: 0,
        ratingCount: 0,
        cancellationTiers: [
          { daysBefore: 7, refundPercent: 100 },
          { daysBefore: 3, refundPercent: 50 },
          { daysBefore: 1, refundPercent: 20 },
        ],
        policyVersion: 3,
        createdAt: this.created(30),
        updatedAt: new Date(),
      });
      hotel.photos.forEach((url, index) => {
        void this.put('media', evalId(`MEDIA:${hotel.key}:${index}`), {
          ownerType: 'hotel',
          ownerId: ids[hotel.key],
          url,
          mime: 'image/jpeg',
          sizeBytes: SEED_IMAGE_BYTES[url],
          createdAt: this.created(30),
        });
      });
    }
    return ids;
  }

  // ----------------------------------------------------------------- accounts

  private async seedAccounts(providers: Record<string, string>): Promise<void> {
    const passwordHash = await hashPassword(EVAL_PASSWORD);
    const now = new Date();
    const defs: Array<{
      key: keyof typeof EVAL_EMAILS;
      name: string;
      providerType?: 'airline' | 'hotel';
      providerId?: string;
      currency?: string;
    }> = [
      { key: 'U1', name: 'Eval Main Traveler' },
      { key: 'U2', name: 'Eval Second Traveler' },
      { key: 'U3', name: 'Eval Suspended Traveler' },
      { key: 'U4', name: 'Eval Locked Traveler' },
      { key: 'U5', name: 'Eval Disposable Traveler' },
      { key: 'U6', name: 'Eval Suspension Traveler' },
      { key: 'U7', name: 'Eval Reset Traveler' },
      { key: 'M1', name: 'Eval Airline Moderator One', providerType: 'airline', providerId: providers.AL1 },
      { key: 'M2', name: 'Eval Airline Moderator Two', providerType: 'airline', providerId: providers.AL2 },
      { key: 'M3', name: 'Eval Hotel Moderator One', providerType: 'hotel', providerId: providers.H1 },
      { key: 'M4', name: 'Eval Hotel Moderator Two', providerType: 'hotel', providerId: providers.H2 },
      { key: 'M5', name: 'Eval Airline Moderator Four', providerType: 'airline', providerId: providers.AL4 },
    ];

    for (const def of defs) {
      const doc: Record<string, unknown> = {
        name: def.name,
        email: EVAL_EMAILS[def.key],
        passwordHash,
        preferredCurrency: def.currency ?? this.currency,
        role: def.key.startsWith('M') ? 'moderator' : 'user',
        status: def.key === 'U3' ? 'suspended' : 'active',
        mustChangePassword: false,
        consentAcceptedAt: now,
        emailVerifiedAt: now,
        failedLoginAttempts: 0,
        // users has Mongoose timestamps; a raw collection upsert bypasses them.
        // Without these, toUserProfile() throws new Date(undefined).toISOString()
        // on login and the author page's joinedAt is malformed.
        createdAt: this.created(30),
        updatedAt: now,
      };
      if (def.providerType && def.providerId) {
        doc.providerType = def.providerType;
        doc.providerId = new Types.ObjectId(def.providerId);
      }
      await this.put('users', evalId(def.key), doc);
    }
  }

  // ------------------------------------------------------------------ flights

  private flightSpecs(): FlightSpec[] {
    const economy = (price: number, capacity = 50, available = capacity, held = 0): CabinSpec => ({
      cabinClass: 'economy',
      capacity,
      available,
      held,
      price,
      freeBags: 1,
      maxBagKg: 23,
    });
    const business = (price: number, capacity = 20): CabinSpec => ({
      cabinClass: 'business',
      capacity,
      available: capacity,
      price,
      freeBags: 2,
      maxBagKg: 32,
    });
    return [
      { key: 'F1', airline: 'AL1', from: 'CAI', to: 'LXR', departDays: 5, departTime: '10:00', arrivalDays: 5, arrivalTime: '12:00', status: 'scheduled', cabins: [economy(minor(1000)), business(minor(2000))] },
      { key: 'F2', airline: 'AL1', from: 'LXR', to: 'CAI', departDays: 9, departTime: '12:00', arrivalDays: 9, arrivalTime: '14:00', status: 'scheduled', cabins: [economy(minor(1000)), business(minor(2000))] },
      { key: 'F3', airline: 'AL1', from: 'CAI', to: 'JFK', departDays: 6, departTime: '09:00', arrivalDays: 6, arrivalTime: '15:00', status: 'scheduled', cabins: [economy(minor(1200), 1, 1)] },
      { key: 'F4', airline: 'AL1', from: 'CAI', to: 'DXB', departDays: 5, departTime: '08:00', arrivalDays: 5, arrivalTime: '11:00', status: 'scheduled', cabins: [economy(minor(1000), 50, 48), business(minor(2000))] },
      { key: 'F5', airline: 'AL1', from: 'CAI', to: 'FRA', departDays: 5, departTime: '11:00', arrivalDays: 5, arrivalTime: '15:30', status: 'scheduled', cabins: [economy(minor(1700), 50, 48, 1), business(minor(3000))] },
      { key: 'F6', airline: 'AL1', from: 'CAI', to: 'LHR', departDays: -3, departTime: '22:00', arrivalDays: -2, arrivalTime: '02:00', status: 'departed', cabins: [economy(minor(2000), 50, 49), business(minor(4000))] },
      { key: 'F7', airline: 'AL1', from: 'LHR', to: 'CAI', departDays: 12, departTime: '08:00', arrivalDays: 12, arrivalTime: '22:00', status: 'scheduled', cabins: [economy(minor(1500)), business(minor(3000))] },
      { key: 'F8', airline: 'AL2', from: 'DXB', to: 'CAI', departDays: 7, departTime: '10:00', arrivalDays: 7, arrivalTime: '12:00', status: 'scheduled', cabins: [economy(minor(900)), business(minor(1800))] },
      { key: 'F9', airline: 'AL4', from: 'CAI', to: 'RUH', departDays: 5, departTime: '09:30', arrivalDays: 5, arrivalTime: '12:30', status: 'scheduled', cabins: [economy(minor(1200), 50, 49), business(minor(2400))] },
      { key: 'F10', airline: 'AL2', from: 'LXR', to: 'CAI', departDays: 5, departTime: '07:00', arrivalDays: 5, arrivalTime: '09:00', status: 'scheduled', cabins: [economy(minor(800)), business(minor(1600))] },
      { key: 'F11', airline: 'AL2', from: 'CAI', to: 'LXR', departDays: 8, departTime: '16:00', arrivalDays: 8, arrivalTime: '18:00', status: 'scheduled', cabins: [economy(minor(800)), business(minor(1600))] },
    ];
  }

  private async seedFlights(): Promise<void> {
    for (const spec of this.flightSpecs()) {
      const originZone = this.airports.get(spec.from)?.timeZone ?? 'UTC';
      const destinationZone = this.airports.get(spec.to)?.timeZone ?? 'UTC';
      const departureUtc = this.timezone.fromLocalDateTime(
        `${addDays(this.date, spec.departDays)}T${spec.departTime}`,
        originZone,
      );
      const arrivalUtc = this.timezone.fromLocalDateTime(
        `${addDays(this.date, spec.arrivalDays)}T${spec.arrivalTime}`,
        destinationZone,
      );
      await this.put('flights', evalId(spec.key), {
        airlineId: new Types.ObjectId(evalId(spec.airline)),
        flightNumber: `EV${spec.key}`,
        departureAirportId: spec.from,
        arrivalAirportId: spec.to,
        departureUtc,
        departureLocalDate: addDays(this.date, spec.departDays),
        arrivalUtc,
        durationMin: Math.max(60, Math.round((arrivalUtc.getTime() - departureUtc.getTime()) / 60_000)),
        status: spec.status,
        cabins: spec.cabins.map(({ price, ...cabin }) => ({
          // Inventory holds query this _id as an ObjectId.
          _id: new Types.ObjectId(evalId(`${spec.key}:${cabin.cabinClass}`)),
          ...cabin,
          // CabinDefinition stores minor units as priceMinor, not price.
          priceMinor: price,
          held: cabin.held ?? 0,
        })),
        createdAt: this.created(30),
        updatedAt: new Date(),
      });
    }
  }

  private flightSpec(key: string): FlightSpec {
    const spec = this.flightSpecs().find((row) => row.key === key);
    if (!spec) throw new Error(`Unknown eval flight ${key}.`);
    return spec;
  }

  private async seedFlightBookings(): Promise<void> {
    const specs: FlightBookingSpec[] = [
      { key: 'FB1', user: 'U1', flight: 'F4', cabin: 'economy', status: 'confirmed', amount: minor(1000), createdDaysAgo: 2 },
      { key: 'FB2', user: 'U1', flight: 'F7', cabin: 'economy', status: 'cancelled', amount: minor(1500), createdDaysAgo: 3, refund: minor(1500) },
      { key: 'FB3', user: 'U2', flight: 'F4', cabin: 'economy', status: 'confirmed', amount: minor(1000), createdDaysAgo: 1, refund: minor(500) },
      { key: 'FB4', user: 'U6', flight: 'F9', cabin: 'economy', status: 'confirmed', amount: minor(1200), createdDaysAgo: 2 },
      { key: 'FB5', user: 'U2', flight: 'F5', cabin: 'economy', status: 'confirmed', amount: minor(1700), createdDaysAgo: 1 },
      { key: 'FB6', user: 'U1', flight: 'F6', cabin: 'economy', status: 'completed', amount: minor(2000), createdDaysAgo: 20, completedDaysAgo: 3 },
      { key: 'FB7', user: 'U2', flight: 'F3', cabin: 'economy', status: 'expired', amount: minor(1200), createdDaysAgo: 1 },
      { key: 'HOLD-F5', user: 'U2', flight: 'F5', cabin: 'economy', status: 'pending_payment', amount: minor(1700), createdDaysAgo: 0, holdFuture: true },
    ];

    for (const spec of specs) {
      const flight = this.flightSpec(spec.flight);
      const cabin = flight.cabins.find((row) => row.cabinClass === spec.cabin);
      if (!cabin) throw new Error(`${spec.key} references a missing cabin.`);
      const bookingId = evalId(spec.key);
      const paymentId = evalId(`PAY:${spec.key}`);
      const isConfirmed = spec.status !== 'expired' && spec.status !== 'pending_payment';
      const reference = isConfirmed ? evalRef('flight', this.date, spec.key) : undefined;
      const holdAt = this.created(spec.createdDaysAgo);
      const holdExpiresAt = spec.holdFuture
        ? new Date(Date.now() + 10 * 60_000)
        : new Date(holdAt.getTime() + 10 * 60_000);

      const doc: Record<string, unknown> = {
        userId: new Types.ObjectId(evalId(spec.user)),
        type: 'one_way',
        segments: [
          {
            flightId: new Types.ObjectId(evalId(spec.flight)),
            cabinId: new Types.ObjectId(evalId(`${spec.flight}:${spec.cabin}`)),
            cabinClass: spec.cabin,
            departureUtc: this.timezone.fromLocalDateTime(
              `${addDays(this.date, flight.departDays)}T${flight.departTime}`,
              this.airports.get(flight.from)?.timeZone ?? 'UTC',
            ),
            arrivalUtc: this.timezone.fromLocalDateTime(
              `${addDays(this.date, flight.arrivalDays)}T${flight.arrivalTime}`,
              this.airports.get(flight.to)?.timeZone ?? 'UTC',
            ),
            priceMinor: cabin.price,
            baggage: {
              freeBags: cabin.freeBags,
              maxBagKg: cabin.maxBagKg,
              extraBagPriceMinor: minor(200),
              maxExtraBags: 2,
            },
          },
        ],
        passengers: [
          {
            name: `Eval ${spec.user} Passenger`,
            dob: '1990-01-01',
            passengerType: 'adult',
            passportNo: `EVAL${spec.user}`,
            extraBags: [],
            feeMinor: 0,
          },
        ],
        passengerCounts: { adults: 1, children: 0, infants: 0 },
        totalMinor: spec.amount,
        status: spec.status,
        holdExpiresAt,
        held: spec.status === 'pending_payment',
        heldSeats:
          spec.status === 'pending_payment' || isConfirmed
            ? [{ flightId: new Types.ObjectId(evalId(spec.flight)), cabinId: new Types.ObjectId(evalId(`${spec.flight}:${spec.cabin}`)), count: 1 }]
            : [],
        policySnapshot: {
          policyVersion: 1,
          cancellationTiers: [
            { daysBefore: 7, refundPercent: 100 },
            { daysBefore: 3, refundPercent: 50 },
            { daysBefore: 1, refundPercent: 20 },
          ],
        },
        policyAcceptedAt: holdAt,
        paymentId: new Types.ObjectId(paymentId),
        changeHistory: [],
        createdAt: holdAt,
        updatedAt: new Date(),
      };
      if (reference) doc.reference = reference;
      if (spec.status === 'cancelled') {
        doc.cancellation = {
          feeMinor: 0,
          refundPercent: 100,
          refundId: new Types.ObjectId(evalId(`REFUND:${spec.key}`)),
          at: holdAt,
        };
      }
      await this.put('flight_bookings', bookingId, doc);

      await this.ensurePayment({
        key: spec.key,
        paymentId,
        bookingType: 'flight',
        bookingId,
        userId: evalId(spec.user),
        amountMinor: spec.amount,
        confirmed: isConfirmed,
        createdAt: holdAt,
      });
      if (spec.refund !== undefined) {
        await this.ensureRefund({
          key: spec.key,
          bookingType: 'flight',
          bookingId,
          paymentId,
          amountMinor: spec.refund,
          reason: 'Evaluation fallback/cancellation refund',
          createdAt: this.created(spec.createdDaysAgo - 1),
        });
      }
      if (spec.status === 'expired') {
        const existing = await this.col('payments').findOne({ _id: this.oid(paymentId) });
        if (existing?.stripePaymentIntentId) {
          await this.stripe.cancelIntent(spec.key, existing.stripePaymentIntentId as string);
        }
      }
    }
  }

  private async ensurePayment(input: {
    key: string;
    paymentId: string;
    bookingType: 'flight' | 'hotel';
    bookingId: string;
    userId: string;
    amountMinor: number;
    confirmed: boolean;
    createdAt: Date;
  }): Promise<string> {
    const existing = await this.col('payments').findOne({ _id: this.oid(input.paymentId) });
    const intentId: string = existing?.stripePaymentIntentId
      ? (existing.stripePaymentIntentId as string)
      : input.confirmed
        ? await this.stripe.confirmIntent(input.key, input.amountMinor)
        : await this.stripe.pendingIntent(input.key, input.amountMinor);
    await this.put('payments', input.paymentId, {
      bookingType: input.bookingType,
      bookingId: new Types.ObjectId(input.bookingId),
      userId: new Types.ObjectId(input.userId),
      amountMinor: input.amountMinor,
      currency: this.currency,
      stripePaymentIntentId: intentId,
      status: input.confirmed ? 'succeeded' : 'pending',
      purpose: 'booking',
      createdAt: input.createdAt,
    });
    return intentId;
  }

  private async ensureRefund(input: {
    key: string;
    bookingType: 'flight' | 'hotel';
    bookingId: string;
    paymentId: string;
    amountMinor: number;
    reason: string;
    createdAt: Date;
  }): Promise<void> {
    const id = evalId(`REFUND:${input.key}`);
    const existing = await this.col('refunds').findOne({ _id: this.oid(id) });
    const payment = await this.col('payments').findOne({ _id: this.oid(input.paymentId) });
    const stripeRefundId: string = existing?.stripeRefundId
      ? (existing.stripeRefundId as string)
      : await this.stripe.refund(input.key, (payment?.stripePaymentIntentId as string) ?? '', input.amountMinor);
    await this.put('refunds', id, {
      paymentId: new Types.ObjectId(input.paymentId),
      bookingId: new Types.ObjectId(input.bookingId),
      bookingType: input.bookingType,
      amountMinor: input.amountMinor,
      currency: this.currency,
      stripeRefundId,
      status: 'refunded',
      reason: input.reason,
      createdAt: input.createdAt,
      retryCount: 0,
    });
  }

  // ---------------------------------------------------------- hotel inventory

  private async seedHotelInventory(): Promise<void> {
    const window = { from: addDays(this.date, 1), to: addDays(this.date, 30) };
    const rooms: Array<{
      key: string;
      hotel: string;
      number: string;
      price: number;
      occupancy: number;
      availability: Array<{ from: string; to: string }>;
      blocked?: Array<{ from: string; to: string; reason: string }>;
      everReserved: boolean;
    }> = [
      { key: 'R1', hotel: 'H1', number: '101', price: minor(1000), occupancy: 2, availability: [window], everReserved: true },
      { key: 'R2', hotel: 'H1', number: '102', price: minor(1500), occupancy: 2, availability: [window], everReserved: true },
      { key: 'R3', hotel: 'H1', number: '103', price: minor(1200), occupancy: 2, availability: [window], everReserved: true },
      { key: 'R4', hotel: 'H1', number: '104', price: minor(1400), occupancy: 2, availability: [window], everReserved: true },
      { key: 'R5', hotel: 'H1', number: '105', price: minor(1600), occupancy: 2, availability: [window], blocked: [{ from: addDays(this.date, 5), to: addDays(this.date, 8), reason: 'Maintenance' }], everReserved: false },
      { key: 'R6', hotel: 'H1', number: '106', price: minor(2000), occupancy: 2, availability: [window], everReserved: false },
      { key: 'R7', hotel: 'H1', number: '107', price: minor(2000), occupancy: 2, availability: [window], everReserved: true },
      { key: 'R8', hotel: 'H1', number: '108', price: minor(900), occupancy: 2, availability: [window], everReserved: true },
      { key: 'H2-201', hotel: 'H2', number: '201', price: minor(800), occupancy: 2, availability: [{ from: addDays(this.date, 5), to: addDays(this.date, 8) }], everReserved: false },
      { key: 'H2-202', hotel: 'H2', number: '202', price: minor(800), occupancy: 2, availability: [{ from: addDays(this.date, 5), to: addDays(this.date, 8) }], everReserved: false },
      { key: 'H4-301', hotel: 'H4', number: '301', price: minor(900), occupancy: 2, availability: [{ from: addDays(this.date, 7), to: addDays(this.date, 9) }], everReserved: false },
      { key: 'H4-302', hotel: 'H4', number: '302', price: minor(1100), occupancy: 3, availability: [{ from: addDays(this.date, 7), to: addDays(this.date, 9) }], everReserved: false },
    ];
    for (const room of rooms) {
      await this.put('rooms', evalId(`ROOM:${room.key}`), {
        hotelId: new Types.ObjectId(evalId(room.hotel)),
        roomNumber: room.number,
        type: 'Standard',
        beds: 1,
        maxOccupancy: room.occupancy,
        pricePerNightMinor: room.price,
        isActive: true,
        availability: room.availability,
        blocked: room.blocked ?? [],
        everReserved: room.everReserved,
        lockVersion: 0,
        createdAt: this.created(30),
        updatedAt: new Date(),
      });
    }
  }

  private async seedHotelBookings(): Promise<void> {
    const specs: HotelBookingSpec[] = [
      { key: 'HB1', user: 'U1', hotel: 'H1', room: 'R7', checkIn: addDays(this.date, -8), checkOut: addDays(this.date, -6), status: 'completed', amount: minor(4000), createdDaysAgo: 20, completedAt: addDays(this.date, -6) },
      { key: 'HB2', user: 'U1', hotel: 'H1', room: 'R1', checkIn: addDays(this.date, 20), checkOut: addDays(this.date, 22), status: 'confirmed', amount: minor(2000), createdDaysAgo: 1 },
      { key: 'HB3', user: 'U2', hotel: 'H1', room: 'R3', checkIn: addDays(this.date, 5), checkOut: addDays(this.date, 7), status: 'expired', amount: minor(2400), createdDaysAgo: 1 },
      { key: 'HB4', user: 'U2', hotel: 'H1', room: 'R8', checkIn: addDays(this.date, 5), checkOut: addDays(this.date, 6), status: 'confirmed', amount: minor(900), createdDaysAgo: 2, refund: minor(450) },
      { key: 'HB5', user: 'U2', hotel: 'H1', room: 'R4', checkIn: addDays(this.date, 6), checkOut: addDays(this.date, 7), status: 'confirmed', amount: minor(1400), createdDaysAgo: 2 },
      { key: 'HB6', user: 'U1', hotel: 'H1', room: 'R3', checkIn: addDays(this.date, 10), checkOut: addDays(this.date, 12), status: 'cancelled', amount: minor(2400), createdDaysAgo: 3, refund: minor(2400) },
    ];

    for (const spec of specs) {
      const roomId = evalId(`ROOM:${spec.room}`);
      const bookingId = evalId(spec.key);
      const paymentId = evalId(`PAY:${spec.key}`);
      const isConfirmed = spec.status !== 'expired';
      const holdAt = this.created(spec.createdDaysAgo);
      const nights = this.nightsBetween(spec.checkIn, spec.checkOut);
      const price = spec.amount / nights.length;
      const doc: Record<string, unknown> = {
        userId: new Types.ObjectId(evalId(spec.user)),
        hotelId: new Types.ObjectId(evalId(spec.hotel)),
        rooms: [
          {
            roomId: new Types.ObjectId(roomId),
            roomNumber: spec.room === 'R1' ? '101' : spec.room === 'R2' ? '102' : spec.room === 'R3' ? '103' : spec.room === 'R4' ? '104' : spec.room === 'R7' ? '107' : '108',
            pricePerNightMinor: price,
            nights: nights.length,
            guests: { adults: 2, children: 0 },
            subtotalMinor: spec.amount,
          },
        ],
        checkIn: spec.checkIn,
        checkOut: spec.checkOut,
        totalMinor: spec.amount,
        status: spec.status,
        holdExpiresAt: new Date(holdAt.getTime() + 10 * 60_000),
        policySnapshot: {
          policyVersion: 3,
          cancellationTiers: [
            { daysBefore: 7, refundPercent: 100 },
            { daysBefore: 3, refundPercent: 50 },
            { daysBefore: 1, refundPercent: 20 },
          ],
          checkInTime: '14:00',
          checkOutTime: '12:00',
        },
        policyAcceptedAt: holdAt,
        paymentId: new Types.ObjectId(paymentId),
        createdAt: holdAt,
        updatedAt: new Date(),
      };
      if (isConfirmed) doc.reference = evalRef('hotel', this.date, spec.key);
      if (spec.completedAt) doc.completedAt = new Date(`${spec.completedAt}T12:00:00Z`);
      if (spec.status === 'cancelled') {
        doc.cancellation = {
          feeMinor: 0,
          refundPercent: 100,
          refundId: new Types.ObjectId(evalId(`REFUND:${spec.key}`)),
          at: holdAt,
        };
      }
      await this.put('hotel_bookings', bookingId, doc);

      await this.ensurePayment({
        key: spec.key,
        paymentId,
        bookingType: 'hotel',
        bookingId,
        userId: evalId(spec.user),
        amountMinor: spec.amount,
        confirmed: isConfirmed,
        createdAt: holdAt,
      });
      if (spec.refund !== undefined) {
        await this.ensureRefund({
          key: spec.key,
          bookingType: 'hotel',
          bookingId,
          paymentId,
          amountMinor: spec.refund,
          reason: 'Evaluation fallback/cancellation refund',
          createdAt: this.created(spec.createdDaysAgo - 1),
        });
      }

      // Confirmed and Completed stays keep their nights; cancelled/expired release them.
      await this.col('room_nights').deleteMany({ bookingId: this.oid(bookingId) });
      if (spec.status === 'confirmed' || spec.status === 'completed') {
        for (const [index, night] of nights.entries()) {
          await this.put('room_nights', evalId(`RN:${spec.key}:${index}`), {
            roomId: new Types.ObjectId(roomId),
            hotelId: new Types.ObjectId(evalId(spec.hotel)),
            date: night,
            bookingId: new Types.ObjectId(bookingId),
            state: 'booked',
          });
        }
      }
    }

    await this.seedReviews();
  }

  private nightsBetween(checkIn: string, checkOut: string): string[] {
    const nights: string[] = [];
    const start = new Date(`${checkIn}T00:00:00Z`);
    const end = new Date(`${checkOut}T00:00:00Z`);
    for (let cursor = new Date(start); cursor < end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      nights.push(cursor.toISOString().slice(0, 10));
    }
    return nights;
  }

  /** RV1: 11 completed stays and 11 reviews on H1, including one by U5. */
  private async seedReviews(): Promise<void> {
    const reviewers = ['U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'M1', 'M2', 'M3', 'M4', 'M5'];
    const ratings = [5, 4, 3, 5, 2, 4, 5, 3, 4, 5, 1];
    const roomId = evalId('ROOM:R2');
    let ratingSum = 0;

    for (const [index, user] of reviewers.entries()) {
      const checkIn = addDays(this.date, -(30 - index * 2));
      const checkOut = addDays(this.date, -(29 - index * 2));
      const bookingId = evalId(`RV1:booking:${index}`);
      const paymentId = evalId(`PAY:RV1:${index}`);
      const created = this.created(30 - index);
      await this.put('hotel_bookings', bookingId, {
        userId: new Types.ObjectId(evalId(user)),
        hotelId: new Types.ObjectId(evalId('H1')),
        rooms: [
          {
            roomId: new Types.ObjectId(roomId),
            roomNumber: '102',
            pricePerNightMinor: minor(1500),
            nights: 1,
            guests: { adults: 2, children: 0 },
            subtotalMinor: minor(1500),
          },
        ],
        checkIn,
        checkOut,
        totalMinor: minor(1500),
        status: 'completed',
        reference: evalRef('hotel', this.date, `RV1-${index}`),
        holdExpiresAt: new Date(created.getTime() + 10 * 60_000),
        policySnapshot: {
          policyVersion: 3,
          cancellationTiers: [
            { daysBefore: 7, refundPercent: 100 },
            { daysBefore: 3, refundPercent: 50 },
            { daysBefore: 1, refundPercent: 20 },
          ],
          checkInTime: '14:00',
          checkOutTime: '12:00',
        },
        policyAcceptedAt: created,
        paymentId: new Types.ObjectId(paymentId),
        completedAt: new Date(`${checkOut}T12:00:00Z`),
        createdAt: created,
        updatedAt: created,
      });
      await this.put('room_nights', evalId(`RN:RV1:${index}`), {
        roomId: new Types.ObjectId(roomId),
        hotelId: new Types.ObjectId(evalId('H1')),
        date: checkIn,
        bookingId: new Types.ObjectId(bookingId),
        state: 'booked',
      });
      await this.ensurePayment({
        key: `RV1:${index}`,
        paymentId,
        bookingType: 'hotel',
        bookingId,
        userId: evalId(user),
        amountMinor: minor(1500),
        confirmed: true,
        createdAt: created,
      });

      const rating = ratings[index];
      ratingSum += rating;
      await this.put('reviews', evalId(`RV1:${index}`), {
        hotelId: new Types.ObjectId(evalId('H1')),
        bookingId: new Types.ObjectId(bookingId),
        userId: new Types.ObjectId(evalId(user)),
        rating,
        comment: `Evaluation review ${index + 1} by ${user}.`,
        isHidden: false,
        createdAt: this.created(29 - index),
      });
    }

    await this.put('hotels', evalId('H1'), {
      ratingAvg: ratingSum / reviewers.length,
      ratingCount: reviewers.length,
    });
  }

  // -------------------------------------------------------------- itineraries

  private day(key: string, order: number, cityId: string, notes: string, activities: Array<{ name: string; cost?: number; currency?: string; images?: string[] }> = [], budgets: Array<{ category: string; amount: number; currency: string }> = []) {
    return {
      _id: new Types.ObjectId(evalId(`${key}:day:${order}`)),
      order,
      cityId,
      notes,
      activities: activities.map((activity, index) => ({
        _id: new Types.ObjectId(evalId(`${key}:day:${order}:activity:${index}`)),
        name: activity.name,
        description: `Evaluation activity: ${activity.name}.`,
        time: '10:00',
        costMinor: activity.cost ?? 0,
        currency: activity.currency ?? this.currency,
        images: activity.images ?? [],
      })),
      budgets: budgets.map((budget, index) => ({
        _id: new Types.ObjectId(evalId(`${key}:day:${order}:budget:${index}`)),
        category: budget.category,
        amountMinor: budget.amount,
        currency: budget.currency,
      })),
      linkedBookings: [],
    };
  }

  private async seedItineraries(): Promise<void> {
    const u1 = evalId('U1');
    const u2 = evalId('U2');
    const u5 = evalId('U5');

    // I1 — private, four days: Cairo, Cairo, Luxor, Luxor.
    const i1Cities = ['cairo', 'cairo', 'luxor', 'luxor'];
    await this.put('itineraries', evalId('I1'), {
      userId: new Types.ObjectId(u1),
      title: 'Eval Cairo and Luxor',
      countries: ['EG'],
      startDate: addDays(this.date, 5),
      visibility: 'private',
      version: 1,
      days: i1Cities.map((city, index) =>
        this.day('I1', index + 1, city, `Day ${index + 1} in ${city}.`, [
          { name: `${city} activity ${index + 1}`, cost: minor(100) },
        ]),
      ),
      transportCosts: [],
      isHidden: false,
    });

    // I2 — public, "Nile" in the title, five days with images, budgets and transport.
    const i2Days = Array.from({ length: 5 }, (_, index) => {
      const order = index + 1;
      const day = this.day(
        'I2',
        order,
        index < 3 ? 'cairo' : 'luxor',
        `Nile day ${order}.`,
        [{ name: `Nile activity ${order}`, cost: minor(120), images: ['/uploads/seed/eval-i2-activity.jpg'] }],
        index === 0
          ? [
              { category: 'food', amount: minor(300), currency: this.currency },
              { category: 'accommodation', amount: minor(800), currency: this.currency },
            ]
          : [],
      );
      return day;
    });
    await this.put('itineraries', evalId('I2'), {
      userId: new Types.ObjectId(u1),
      title: 'Eval Nile Discovery',
      countries: ['EG'],
      startDate: addDays(this.date, 6),
      visibility: 'public',
      version: 1,
      days: i2Days,
      transportCosts: [
        {
          _id: new Types.ObjectId(evalId('I2:transport:0')),
          mode: 'train',
          fromCityId: 'cairo',
          toCityId: 'luxor',
          amountMinor: minor(200),
          currency: this.currency,
          dayId: i2Days[2]._id,
        },
      ],
      isHidden: false,
    });

    // I3 / I3c — a 60-day public itinerary and U2's clone of it.
    const i3Days = Array.from({ length: 60 }, (_, index) =>
      this.day('I3', index + 1, index % 2 === 0 ? 'cairo' : 'luxor', `Disposable day ${index + 1}.`, [
        { name: `Disposable activity ${index + 1}` },
      ]),
    );
    await this.put('itineraries', evalId('I3'), {
      userId: new Types.ObjectId(u1),
      title: 'Eval 60 Day Egypt',
      countries: ['EG'],
      startDate: addDays(this.date, 5),
      visibility: 'public',
      version: 1,
      days: i3Days,
      transportCosts: [],
      isHidden: false,
    });
    const i3cDays = Array.from({ length: 60 }, (_, index) =>
      this.day('I3c', index + 1, index % 2 === 0 ? 'cairo' : 'luxor', `Cloned day ${index + 1}.`, [
        { name: `Cloned activity ${index + 1}` },
      ]),
    );
    await this.put('itineraries', evalId('I3c'), {
      userId: new Types.ObjectId(u2),
      title: 'Eval 60 Day Egypt (copy)',
      countries: ['EG'],
      startDate: addDays(this.date, 5),
      visibility: 'public',
      version: 1,
      days: i3cDays,
      transportCosts: [],
      sourceItineraryId: new Types.ObjectId(evalId('I3')),
      sourceAuthorId: new Types.ObjectId(u1),
      isHidden: false,
    });

    // I4 — exactly 4,500 EGP, all in EGP, nothing else.
    const i4Day = this.day('I4', 1, 'cairo', 'Budget day.', [{ name: 'Paid activity', cost: minor(700), currency: this.currency }], [
      { category: 'food', amount: minor(500), currency: this.currency },
      { category: 'accommodation', amount: minor(2000), currency: this.currency },
      { category: 'in_city_transport', amount: minor(300), currency: this.currency },
    ]);
    await this.put('itineraries', evalId('I4'), {
      userId: new Types.ObjectId(u1),
      title: 'Eval Budget Egypt',
      countries: ['EG'],
      startDate: addDays(this.date, 5),
      visibility: 'private',
      version: 1,
      days: [i4Day],
      transportCosts: [
        {
          _id: new Types.ObjectId(evalId('I4:transport:0')),
          mode: 'train',
          fromCityId: 'cairo',
          toCityId: 'luxor',
          amountMinor: minor(1000),
          currency: this.currency,
          dayId: i4Day._id,
        },
      ],
      isHidden: false,
    });

    // I5 — mixed EGP / USD.
    const i5Day = this.day('I5', 1, 'cairo', 'Mixed currency day.', [{ name: 'Dollar activity', cost: minor(50), currency: 'USD' }], [
      { category: 'food', amount: minor(1000), currency: this.currency },
    ]);
    await this.put('itineraries', evalId('I5'), {
      userId: new Types.ObjectId(u1),
      title: 'Eval Mixed Currency',
      countries: ['EG'],
      startDate: addDays(this.date, 7),
      visibility: 'private',
      version: 1,
      days: [i5Day],
      transportCosts: [],
      isHidden: false,
    });

    // I6 / I7 — other public itineraries.
    for (const [key, user, title] of [
      ['I6', u5, 'Eval U5 Public Plan'],
      ['I7', u2, 'Eval U2 Public Plan'],
    ] as const) {
      await this.put('itineraries', evalId(key), {
        userId: new Types.ObjectId(user),
        title,
        countries: ['EG'],
        startDate: addDays(this.date, 6),
        visibility: 'public',
        version: 1,
        days: [
          this.day(key, 1, 'cairo', 'Public day.', [{ name: 'Public activity', cost: minor(150) }]),
        ],
        transportCosts: [],
        isHidden: false,
      });
    }

    // FX1 — cached rates for D in the platform currency.
    await this.col('exchange_rates').updateOne(
      { date: this.date, base: this.currency },
      {
        $set: {
          date: this.date,
          base: this.currency,
          rates: {
            EGP: 1,
            USD: 0.0204,
            EUR: 0.0189,
            GBP: 0.0161,
            AED: 0.0749,
            SAR: 0.0765,
            JPY: 3.12,
          },
          fetchedAt: new Date(),
        },
      },
      { upsert: true },
    );
  }

  // ------------------------------------------------------------ blog & admin

  private async seedContent(): Promise<void> {
    const postDefs: Array<{
      key: string;
      user: string;
      title: string;
      tags: string[];
      status: 'draft' | 'published';
      images?: string[];
      likes: number;
      comments: number;
      daysAgo: number;
    }> = [
      { key: 'P1', user: 'U1', title: 'Eval draft in Alexandria', tags: ['egypt', 'coast'], status: 'draft', images: ['/uploads/seed/eval-p1.jpg'], likes: 0, comments: 0, daysAgo: 1 },
      { key: 'P2', user: 'U1', title: 'Eval Nile journey', tags: ['egypt', 'nile'], status: 'published', images: ['/uploads/seed/eval-p2-1.jpg', '/uploads/seed/eval-p2-2.jpg'], likes: 1, comments: 2, daysAgo: 2 },
      { key: 'P3', user: 'U2', title: 'Eval Second Traveler post', tags: ['egypt'], status: 'published', likes: 0, comments: 0, daysAgo: 2 },
    ];
    const searchUsers = ['U3', 'U4', 'U5', 'U6', 'U7', 'M1', 'M2', 'M3', 'M4', 'M5', 'A1'];
    searchUsers.forEach((user, index) => {
      const likes = 20 + index;
      const comments = index;
      // P13 (index 9) and P14 (index 10) share a score (38) but not a date.
      const finalLikes = index === 10 ? likes - 2 : likes;
      postDefs.push({
        key: `P${index + 4}`,
        user,
        title: `Eval Luxor diaries ${index + 1}`,
        tags: ['luxor', 'egypt'],
        status: 'published',
        likes: finalLikes,
        comments,
        daysAgo: 30 - index * 2,
      });
    });
    postDefs.push({ key: 'P15', user: 'U5', title: 'Eval disposable post', tags: ['egypt'], status: 'published', likes: 0, comments: 0, daysAgo: 1 });

    for (const post of postDefs) {
      const created = this.created(post.daysAgo);
      await this.put('posts', evalId(post.key), {
        authorId: new Types.ObjectId(post.user === 'A1' ? this.adminId() : evalId(post.user)),
        title: post.title,
        body: `${post.title}. Synthetic evaluation content about Egypt and Luxor.`,
        tags: post.tags,
        images: post.images ?? [],
        status: post.status,
        likeCount: post.likes,
        commentCount: post.comments,
        score: post.likes + post.comments,
        isHidden: false,
        createdAt: created,
        updatedAt: created,
      });
      (post.images ?? []).forEach((url, index) => {
        void this.put('media', evalId(`MEDIA:${post.key}:${index}`), {
          ownerType: 'post',
          ownerId: new Types.ObjectId(evalId(post.key)),
          url,
          mime: 'image/jpeg',
          sizeBytes: SEED_IMAGE_BYTES[url],
          createdAt: created,
        });
      });
    }

    // C1 + L1 on P2, C2 (reported), C3 (unreported) on P6.
    await this.put('comments', evalId('C1'), {
      postId: new Types.ObjectId(evalId('P2')),
      authorId: new Types.ObjectId(evalId('U2')),
      body: 'Evaluation comment C1 by U2.',
      isHidden: false,
      createdAt: this.created(1),
      updatedAt: this.created(1),
    });
    await this.put('likes', evalId('L1'), {
      postId: new Types.ObjectId(evalId('P2')),
      userId: new Types.ObjectId(evalId('U2')),
    });
    await this.put('comments', evalId('C2'), {
      postId: new Types.ObjectId(evalId('P2')),
      authorId: new Types.ObjectId(evalId('U3')),
      body: 'Evaluation comment C2, reported in REP2.',
      isHidden: false,
      createdAt: this.created(1),
      updatedAt: this.created(1),
    });
    await this.put('comments', evalId('C3'), {
      postId: new Types.ObjectId(evalId('P6')),
      authorId: new Types.ObjectId(evalId('U4')),
      body: 'Evaluation comment C3, not reported (MOD1).',
      isHidden: false,
      createdAt: this.created(4),
      updatedAt: this.created(4),
    });

    // REP1-P4: four open reports by different users.
    const reports: Array<{ key: string; reporter: string; targetType: string; targetId: string; reason: string }> = [
      { key: 'REP1', reporter: 'U7', targetType: 'post', targetId: evalId('P5'), reason: 'Evaluation report of a post.' },
      { key: 'REP2', reporter: 'U5', targetType: 'comment', targetId: evalId('C2'), reason: 'Evaluation report of a comment.' },
      { key: 'REP3', reporter: 'U6', targetType: 'review', targetId: evalId('RV1:4'), reason: 'Evaluation report of a review.' },
      { key: 'REP4', reporter: 'U4', targetType: 'itinerary', targetId: evalId('I7'), reason: 'Evaluation report of an itinerary.' },
    ];
    for (const report of reports) {
      await this.put('reports', evalId(report.key), {
        reporterId: new Types.ObjectId(evalId(report.reporter)),
        targetType: report.targetType,
        targetId: new Types.ObjectId(report.targetId),
        reason: report.reason,
        status: 'open',
        createdAt: this.created(1),
      });
    }

    // LOG1: at least three historic admin actions.
    const auditActions: Array<{ action: string; targetType: string; target: string }> = [
      { action: 'moderator_created', targetType: 'User', target: evalId('M1') },
      { action: 'account_suspended', targetType: 'User', target: evalId('U3') },
      { action: 'report_decided', targetType: 'Report', target: evalId('REP1') },
    ];
    for (const [index, entry] of auditActions.entries()) {
      await this.put('audit_logs', evalId(`LOG1:${index}`), {
        actorId: new Types.ObjectId(this.adminId()),
        action: entry.action,
        targetType: entry.targetType,
        targetId: new Types.ObjectId(entry.target),
        metadata: { source: 'eval-seed', index },
        createdAt: this.created(10 - index),
      });
    }

    // NOT1: three unread notifications for U1.
    const notifications: Array<{ type: string; payload: Record<string, unknown> }> = [
      { type: 'booking_confirmed', payload: { reference: evalRef('flight', this.date, 'FB1'), bookingType: 'flight', bookingId: evalId('FB1'), status: 'confirmed', amountMinor: minor(1000) } },
      { type: 'refund_issued', payload: { reference: evalRef('flight', this.date, 'FB3'), bookingType: 'flight', bookingId: evalId('FB3'), status: 'refunded', amountMinor: minor(500) } },
      { type: 'schedule_changed', payload: { reference: evalRef('flight', this.date, 'FB1'), bookingType: 'flight', bookingId: evalId('FB1'), status: 'confirmed', effectiveDate: addDays(this.date, 5) } },
    ];
    for (const [index, notification] of notifications.entries()) {
      await this.put('notifications', evalId(`NOT1:${index}`), {
        userId: new Types.ObjectId(evalId('U1')),
        type: notification.type,
        payload: notification.payload,
        emailStatus: 'sent',
        createdAt: this.created(3 - index),
      });
    }
  }

  private adminId(): string {
    return this.adminIdValue || evalId('ADMIN');
  }

  // ------------------------------------------------------------ short clocks

  private async applyTimeSensitive(): Promise<void> {
    // A fresh token each re-apply means Stripe creates a genuinely new pending
    // intent instead of replaying an earlier idempotency response.
    const runToken = `apply-${compactDate(this.date)}-${Date.now()}`;
    const stripe = this.stripe.withRunToken(runToken);
    const now = Date.now();

    // U4 — five failed logins and a lock that expires in 15 minutes.
    await this.col('users').updateOne(
      { _id: this.oid(evalId('U4')) },
      { $set: { failedLoginAttempts: 5, lockedUntil: new Date(now + 15 * 60_000) } },
    );

    // HOLD-F5 — a live 10-minute pending_payment hold with a real Stripe intent.
    const holdId = evalId('HOLD-F5');
    const hold = await this.col('flight_bookings').findOne({ _id: this.oid(holdId) });
    const oldIntent = hold?.paymentId
      ? (await this.col('payments').findOne({ _id: this.oid(evalId('PAY:HOLD-F5')) }))?.stripePaymentIntentId
      : undefined;
    if (oldIntent) await stripe.cancelIntent(`HOLD-F5:old:${runToken}`, String(oldIntent));
    const holdIntent = await stripe.pendingIntent(`HOLD-F5:${runToken}`, minor(1700));
    await this.col('flight_bookings').updateOne(
      { _id: this.oid(holdId) },
      {
        $set: {
          status: 'pending_payment',
          holdExpiresAt: new Date(now + 10 * 60_000),
          held: true,
          updatedAt: new Date(),
        },
        $unset: { reference: '' },
      },
    );
    await this.col('payments').updateOne(
      { _id: this.oid(evalId('PAY:HOLD-F5')) },
      {
        $set: {
          stripePaymentIntentId: holdIntent,
          status: 'pending',
          amountMinor: minor(1700),
          currency: this.currency,
        },
      },
      { upsert: true },
    );

    // FB7 / HB3 — expired holds, seats/rooms released, Stripe intents cancelled.
    for (const key of ['FB7', 'HB3'] as const) {
      const collection = key === 'FB7' ? 'flight_bookings' : 'hotel_bookings';
      const id = evalId(key);
      await this.col(collection).updateOne(
        { _id: this.oid(id) },
        {
          $set: { status: 'expired', holdExpiresAt: new Date(now - 60 * 60_000), held: false, updatedAt: new Date() },
          $unset: { reference: '' },
        },
      );
      if (key === 'HB3') await this.col('room_nights').deleteMany({ bookingId: this.oid(id) });
      const paymentId = evalId(`PAY:${key}`);
      const payment = await this.col('payments').findOne({ _id: this.oid(paymentId) });
      if (payment?.stripePaymentIntentId) {
        await stripe.cancelIntent(`${key}:expired`, String(payment.stripePaymentIntentId));
      }
      await this.col('payments').updateOne({ _id: this.oid(paymentId) }, { $set: { status: 'failed' } });
    }

    // S1 — a non-revoked U2 session whose activity is 35 minutes old.
    const sessionId = evalId('S1');
    const jti = randomToken(24);
    await this.col('sessions').updateOne(
      { _id: this.oid(sessionId) },
      {
        $set: {
          userId: new Types.ObjectId(evalId('U2')),
          refreshJtiHash: hashToken(jti),
          lastActivityAt: new Date(now - 35 * 60_000),
          expiresAt: new Date(now + 7 * 24 * 60 * 60_000),
          ip: '127.0.0.1',
          userAgent: 'Evaluation Seed',
        },
        $unset: { revokedAt: '' },
      },
      { upsert: true },
    );
    const subject = evalId('U2');
    this.s1Cookies = {
      access: this.tokens.signAccess({ sub: subject, sid: sessionId, role: 'user', mcp: false }),
      refresh: this.tokens.signRefresh(subject, sessionId, jti),
    };
  }

  private async reapplyTimeSensitive(): Promise<void> {
    await this.loadAirports();
    await this.applyTimeSensitive();
  }

  // ------------------------------------------------------------------ cleanup

  private async deleteLiveCreated(): Promise<void> {
    const mod = await this.col('users').findOne({ email: EVAL_NEW_MOD_EMAIL });
    const airline = await this.col('airlines').findOne({ code: EVAL_LIVE_AIRLINE.code });
    const hotel = await this.col('hotels').findOne({ name: EVAL_LIVE_HOTEL.name });

    const airlineObjectId = airline ? new Types.ObjectId(String(airline._id)) : undefined;
    const hotelObjectId = hotel ? new Types.ObjectId(String(hotel._id)) : undefined;
    const removedUserIds = [
      mod?._id,
      airlineObjectId ? await this.providerModeratorId(String(airlineObjectId), 'airline') : undefined,
      hotelObjectId ? await this.providerModeratorId(String(hotelObjectId), 'hotel') : undefined,
    ].filter((id): id is string => id !== undefined && id !== null);

    if (airline && airlineObjectId) {
      const flightIds = (
        await this.col('flights').find({ airlineId: airlineObjectId }, { projection: { _id: 1 } }).toArray()
      ).map((row) => new Types.ObjectId(row._id));
      await this.col('flight_bookings').deleteMany({ 'segments.flightId': { $in: flightIds } });
      await this.col('flights').deleteMany({ airlineId: airlineObjectId });
      await this.col('users').deleteMany({ providerType: 'airline', providerId: airlineObjectId });
    }
    if (hotel && hotelObjectId) {
      const roomIds = (
        await this.col('rooms').find({ hotelId: hotelObjectId }, { projection: { _id: 1 } }).toArray()
      ).map((row) => new Types.ObjectId(row._id));
      await this.col('room_nights').deleteMany({ hotelId: hotelObjectId });
      await this.col('hotel_bookings').deleteMany({ hotelId: hotelObjectId });
      await this.col('rooms').deleteMany({ hotelId: { $in: roomIds } });
      await this.col('users').deleteMany({ providerType: 'hotel', providerId: hotelObjectId });
    }
    await this.col('airlines').deleteMany({ code: EVAL_LIVE_AIRLINE.code });
    await this.col('hotels').deleteMany({ name: EVAL_LIVE_HOTEL.name });
    await this.col('users').deleteMany({ email: EVAL_NEW_MOD_EMAIL });
    if (removedUserIds.length > 0) {
      await this.col('sessions').deleteMany({ userId: { $in: removedUserIds.map((id) => new Types.ObjectId(id)) } });
      await this.col('users').deleteMany({ _id: { $in: removedUserIds.map((id) => this.oid(id)) } });
    }
    this.logger.log('Deleted live-created test entities (NEW-MOD, AL3, H3) if present.');
  }

  private async providerModeratorId(providerId: string, providerType: string): Promise<string | undefined> {
    const row = await this.col('users').findOne({
      providerType,
      providerId: new Types.ObjectId(providerId),
    });
    return row ? String(row._id) : undefined;
  }

  // ------------------------------------------------------------------ output

  private printManifest(providers: Record<string, string>): void {
    const lines: string[] = [
      '',
      '=== EVALUATION CREDENTIAL MANIFEST (non-secret test values) ===',
      `Evaluation date D = ${this.date}; platform currency = ${this.currency}`,
      `Stripe mode = ${this.stripe.isLocal ? 'synthetic (--allow-local-stripe)' : 'real Stripe test mode'}; key never printed.`,
      `Test password for all seeded accounts below: ${EVAL_PASSWORD}`,
      `Admin (A1): ${this.config.get<string>('SEED_ADMIN_EMAIL') ?? '(set SEED_ADMIN_EMAIL)'} — password from SEED_ADMIN_PASSWORD (never printed).`,
      '',
      'Travelers:',
    ];
    for (const key of ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7'] as const) {
      lines.push(`  ${key}  ${EVAL_EMAILS[key]}`);
    }
    lines.push('', 'Moderators (provider):');
    const providerNames: Record<string, string> = {
      M1: `airline ${providers.AL1} (AL1)`,
      M2: `airline ${providers.AL2} (AL2)`,
      M3: `hotel ${providers.H1} (H1)`,
      M4: `hotel ${providers.H2} (H2)`,
      M5: `airline ${providers.AL4} (AL4)`,
    };
    for (const key of ['M1', 'M2', 'M3', 'M4', 'M5'] as const) {
      lines.push(`  ${key}  ${EVAL_EMAILS[key]}  -> ${providerNames[key]}`);
    }
    lines.push(
      '',
      'Short-clock rows (re-apply right before the slot):',
      `  U4=${EVAL_EMAILS.U4} (15-min lock, 5 failed logins)`,
      '  HOLD-F5 (10-min hold on F5), FB7 + HB3 (expired holds), S1 (U2 session, 35-min idle)',
      `  S1 session id: ${evalId('S1')}`,
      `  S1 access cookie:  access=${this.s1Cookies?.access ?? '(re-apply to mint)'}`,
      `  S1 refresh cookie: refresh=${this.s1Cookies?.refresh ?? '(re-apply to mint)'}`,
      '',
      'Prepared (NOT seeded) for live creation:',
      `  NEW-MOD email: ${EVAL_NEW_MOD_EMAIL} / temporary password: ${EVAL_NEW_MOD_PASSWORD}`,
      `  AL3: name="${EVAL_LIVE_AIRLINE.name}", code="${EVAL_LIVE_AIRLINE.code}" (prepare a logo file)`,
      `  H3: name="${EVAL_LIVE_HOTEL.name}", address="${EVAL_LIVE_HOTEL.address}" (prepare a photo file)`,
      '',
      'Commands:',
      '  npm run seed:eval -- --date 2026-12-14',
      '  npm run seed:reset -- --date 2026-12-14',
      '  npm run seed:reset -- --date 2026-12-14 --reapply-only',
      '================================================================',
      '',
    );
    console.log(lines.join('\n'));
  }
}

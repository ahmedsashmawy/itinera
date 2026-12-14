import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { NestFactory } from '@nestjs/core';

import { CommonModule } from '../../common/common.module';
import { validateEnv } from '../../config/env';
import { mongooseOptions } from '../../database/mongoose.config';
import { AuditLog, AuditLogSchema } from '../../database/schemas/audit-log.schema';
import { ExchangeRateSchema } from '../../database/schemas/exchange-rate.schema';
import { HotelSchema, RoomSchema } from '../../database/schemas/hotel-catalog.schema';
import { AirlineSchema, FlightSchema } from '../../database/schemas/flight-catalog.schema';
import { Media, MediaSchema } from '../../modules/media/schemas/media.schema';
import { Notification, NotificationSchema } from '../../database/schemas/notification.schema';
import { Payment, PaymentSchema, Refund, RefundSchema } from '../../database/schemas/payment.schema';
import {
  Comment,
  CommentSchema,
  Like,
  LikeSchema,
  Post,
  PostSchema,
} from '../../database/schemas/post.schema';
import {
  AirportSchema,
  AttractionSchema,
  CitySchema,
  CountrySchema,
} from '../../database/schemas/reference.schemas';
import { Session, SessionSchema } from '../../database/schemas/session.schema';
import { User, UserSchema } from '../../database/schemas/user.schema';
import {
  FLIGHT_BOOKING_MODEL,
  FlightBookingSchema,
} from '../../modules/flights/schemas/flight-booking.schema';
import {
  HOTEL_BOOKING_MODEL,
  HotelBookingSchema,
} from '../../hotel-bookings/schemas/hotel-booking.schema';
import { REVIEW_MODEL, ReviewSchema } from '../../hotel-bookings/schemas/review.schema';
import { ROOM_NIGHT_MODEL, RoomNightSchema } from '../../hotel-bookings/schemas/room-night.schema';
import { Report, ReportSchema } from '../../modules/reports/schemas/report.schema';
import { Itinerary, ItinerarySchema } from '../../itineraries/schemas/itinerary.schema';
import { SeedService } from '../seed.service';
import { EvalSeedService } from './eval-seed.service';

/**
 * Standalone Nest context for `seed:eval` / `seed:reset`. Every collection the
 * seed list touches is registered here, plus the ordinary SeedService so REF,
 * A1 and the official CSVs come from the same upsert path as `npm run seed`.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env', validate: validateEnv }),
    MongooseModule.forRootAsync({ inject: [ConfigService], useFactory: mongooseOptions }),
    CommonModule,
    MongooseModule.forFeature([
      { name: 'Country', schema: CountrySchema },
      { name: 'City', schema: CitySchema },
      { name: 'Airport', schema: AirportSchema },
      { name: 'Attraction', schema: AttractionSchema },
      { name: User.name, schema: UserSchema },
      { name: Session.name, schema: SessionSchema },
      { name: 'Airline', schema: AirlineSchema },
      { name: 'Flight', schema: FlightSchema },
      { name: 'Hotel', schema: HotelSchema },
      { name: 'Room', schema: RoomSchema },
      { name: FLIGHT_BOOKING_MODEL, schema: FlightBookingSchema },
      { name: HOTEL_BOOKING_MODEL, schema: HotelBookingSchema },
      { name: ROOM_NIGHT_MODEL, schema: RoomNightSchema },
      { name: REVIEW_MODEL, schema: ReviewSchema },
      { name: Payment.name, schema: PaymentSchema },
      { name: Refund.name, schema: RefundSchema },
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: 'ExchangeRate', schema: ExchangeRateSchema },
      { name: Post.name, schema: PostSchema },
      { name: Comment.name, schema: CommentSchema },
      { name: Like.name, schema: LikeSchema },
      { name: Report.name, schema: ReportSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: Notification.name, schema: NotificationSchema },
      { name: Media.name, schema: MediaSchema },
    ]),
  ],
  providers: [SeedService, EvalSeedService],
})
export class EvalSeedModule {}

/** Factory used by both entrypoints so the bootstrap stays in one place. */
export async function openEvalContext(): Promise<Awaited<ReturnType<typeof NestFactory.createApplicationContext>>> {
  return NestFactory.createApplicationContext(EvalSeedModule);
}

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { AppThrottlerGuard } from './common/throttling/app-throttler.guard';
import { FavouritesModule } from './modules/favourites/favourites.module';
import { ErrorFilter } from './common/filters/error.filter';
import { AppValidationPipe } from './common/validation/app-validation.pipe';
import { validateEnv } from './config/env';
import { HotelBookingsModule } from './hotel-bookings/hotel-bookings.module';
import { mongooseOptions } from './database/mongoose.config';
import { AdminModule } from './modules/admin/admin.module';
import { AuditModule } from './modules/audit/audit.module';
import { AirlinesModule } from './modules/airlines/airlines.module';
import { AuthModule } from './modules/auth/auth.module';
import { BlogModule } from './modules/blog/blog.module';
import { FlightsModule } from './modules/flights/flights.module';
import { HotelsModule } from './modules/hotels/hotels.module';
import { FxModule } from './modules/fx/fx.module';
import { HealthModule } from './modules/health/health.module';
import { MailModule } from './modules/mail/mail.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ReferenceModule } from './modules/reference/reference.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UsersModule } from './modules/users/users.module';

import { ItinerariesModule } from './itineraries/itineraries.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // In tests the suite sets process.env itself (in-memory replica set); the
      // file must not overwrite it.
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      envFilePath: '.env',
      validate: validateEnv,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: mongooseOptions,
    }),
    // Registered here so every lane can add a @Cron job; each job checks
    // ENABLE_SCHEDULER itself, and the job lease (PLAN.md 8.7) makes a second
    // machine a no-op rather than a duplicate run.
    ScheduleModule.forRoot(),
    // GEN-11: one fixed window per route and client; `@Throttle` tightens the
    // expensive search and payment routes, `@SkipThrottle` exempts webhooks and
    // the health probe.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    CommonModule,
    MailModule,
    MediaModule,
    AuditModule,
    NotificationsModule,
    ReferenceModule,
    AirlinesModule,
    FlightsModule,
    PaymentsModule,
    BlogModule,
    FavouritesModule,
    FxModule,
    HealthModule,
    AuthModule,
    UsersModule,
    HotelBookingsModule,
    // Route order (api-conventions.md 12): P6's literal `hotels/search` must be registered
    // before this module's `hotels/:id`, so the hotel-bookings module is imported ABOVE this line.
    HotelsModule,
    AdminModule,
    ReportsModule,
    ItinerariesModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ErrorFilter },
    { provide: APP_PIPE, useClass: AppValidationPipe },
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
  ],
})
export class AppModule {}
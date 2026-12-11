import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AirportSchema, CitySchema, CountrySchema } from '../database/schemas/reference.schemas';
import { User, UserSchema } from '../database/schemas/user.schema';
import { Report, ReportSchema } from '../modules/reports/schemas/report.schema';
import { FlightsModule } from '../modules/flights/flights.module';
import { FxModule } from '../modules/fx/fx.module';
import { HotelBookingsModule } from '../hotel-bookings/hotel-bookings.module';
import {
  HOTEL_BOOKING_MODEL,
  HotelBookingSchema,
} from '../hotel-bookings/schemas/hotel-booking.schema';
import { ReferenceModule } from '../modules/reference/reference.module';
import {
  ActivitiesController,
  BudgetsController,
  ExchangeRatesController,
  ItinerariesController,
  TransportCostsController,
} from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';

/**
 * Itineraries (P8, PLAN.md §1.1 module list).
 *
 * `ReferenceModule` exports `CurrencyService` (the supported-currency list) and
 * `FxModule` exports `FxService` (the one daily cache), so ITN-18 converts
 * through P1's services instead of a second cache. `FlightsModule` exports
 * `FlightSearchService`, which ITN-26 reuses per destination airport rather
 * than querying flights itself, and `HotelBookingsModule` exports P6's
 * `HotelSearchService`, which ITN-25 calls for a city group's stay.
 *
 * The `Country`, `City`, `Airport` and `User` models are registered here for
 * read-only validation and the ITN-21 "owner active" filter — P1 owns the
 * reference data and the user schema.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: 'Country', schema: CountrySchema },
      { name: 'City', schema: CitySchema },
      { name: 'Airport', schema: AirportSchema },
      { name: User.name, schema: UserSchema },
      // ACC-11 / GEN-10: an admin may read a private itinerary only once it is reported.
      { name: Report.name, schema: ReportSchema },
      // ITN-27 reads a confirmed hotel booking's owner, status and total. The
      // flight booking model comes from FlightsModule's exported MongooseModule.
      { name: HOTEL_BOOKING_MODEL, schema: HotelBookingSchema },
    ]),
    ReferenceModule,
    FxModule,
    FlightsModule,
    HotelBookingsModule,
  ],
  controllers: [
    ItinerariesController,
    ActivitiesController,
    BudgetsController,
    TransportCostsController,
    ExchangeRatesController,
  ],
  providers: [ItinerariesService],
  exports: [ItinerariesService],
})
export class ItinerariesModule {}

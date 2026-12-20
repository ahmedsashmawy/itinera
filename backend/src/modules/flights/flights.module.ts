import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import { PdfDocumentService } from '../../common/pdf/pdf-document.service';
import { platformCurrency } from '../../config/env';
import {
  Flight,
  FlightSchema,
  Seat,
  SeatSchema,
} from '../../database/schemas/flight-catalog.schema';
import { AirportSchema } from '../../database/schemas/reference.schemas';
import { AirlinesModule } from '../airlines/airlines.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { CurrencyService } from '../reference/currency.service';
import { ReferenceModule } from '../reference/reference.module';
import { LocalFlightBookingsAdapter } from './adapters/local-flight-bookings.adapter';
import { LocalRefundAdapter } from './adapters/local-refund.adapter';
import { PaymentsRefundAdapter } from './adapters/payments-refund.adapter';
import { AirportsController } from './airports.controller';
import { FlightBookingsController } from './flight-bookings.controller';
import { FlightBookingsService } from './flight-bookings.service';
import { FlightCatalogController } from './flight-catalog.controller';
import { FlightSearchService } from './flight-search.service';
import { FlightSeatController, FlightSeatMapController } from './flight-seat.controller';
import { FlightSeatService } from './flight-seat.service';
import { FlightsController } from './flights.controller';
import { FlightsService } from './flights.service';
import { FlightStatusScheduler } from './flights.scheduler';
import { FlightInventoryService } from './inventory/flight-inventory.service';
import { FLIGHT_BOOKINGS } from './ports/flight-bookings.port';
import { FLIGHT_INVENTORY } from './ports/flight-inventory.port';
import { REFUND } from './ports/refund.port';
import {
  FLIGHT_BOOKING_MODEL,
  FlightBookingSchema,
} from './schemas/flight-booking.schema';

/**
 * The flights module: P3's catalog and seat map, P4's search, booking vertical
 * and the one PDF renderer.
 *
 * `PLAN.md` 8.9: `FlightsController` (the literal `flights/search`) is declared
 * before `FlightCatalogController` (the parameterised `flights/:id`), or Nest
 * feeds `search` to ParseObjectIdPipe.
 *
 * P3's three ports are the only place it touches P4/P7 data. `FLIGHT_INVENTORY`
 * binds to P4's `FlightInventoryService` — the seat arithmetic lives there and
 * nowhere else (`docs/design/modules.md` 3). `REFUND` binds to P7's adapter,
 * which keeps the local row only for a seeded booking without a payment; the
 * booking reads still use the local adapter over the real collection.
 *
 * Exports the inventory adapter for P7's transitions, the search service for
 * P8's ITN-26 and the PDF service for P5's ITN-28.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: Seat.name, schema: SeatSchema },
      { name: 'Airport', schema: AirportSchema },
      { name: FLIGHT_BOOKING_MODEL, schema: FlightBookingSchema },
    ]),
    AirlinesModule,
    NotificationsModule,
    forwardRef(() => PaymentsModule),
    ReferenceModule,
  ],
  controllers: [
    FlightsController,
    FlightCatalogController,
    FlightSeatMapController,
    FlightSeatController,
    AirportsController,
    FlightBookingsController,
  ],
  providers: [
    FlightsService,
    FlightSeatService,
    FlightStatusScheduler,
    FlightSearchService,
    FlightInventoryService,
    FlightBookingsService,
    {
      provide: PdfDocumentService,
      inject: [CurrencyService, ConfigService],
      useFactory: (money: CurrencyService, config: ConfigService) =>
        new PdfDocumentService(
          money,
          platformCurrency(config),
        ),
    },
    { provide: FLIGHT_INVENTORY, useExisting: FlightInventoryService },
    { provide: FLIGHT_BOOKINGS, useClass: LocalFlightBookingsAdapter },
    LocalRefundAdapter,
    { provide: REFUND, useClass: PaymentsRefundAdapter },
  ],
  exports: [
    FlightsService,
    FlightSearchService,
    FlightInventoryService,
    FlightBookingsService,
    PdfDocumentService,
    MongooseModule,
  ],
})
export class FlightsModule {}

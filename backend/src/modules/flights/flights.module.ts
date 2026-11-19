import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Flight,
  FlightSchema,
  Seat,
  SeatSchema,
} from '../../database/schemas/flight-catalog.schema';
import { AirportSchema } from '../../database/schemas/reference.schemas';
import { AirlinesModule } from '../airlines/airlines.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LocalFlightBookingsAdapter } from './adapters/local-flight-bookings.adapter';
import { LocalFlightInventoryAdapter } from './adapters/local-flight-inventory.adapter';
import { LocalRefundAdapter } from './adapters/local-refund.adapter';
import { AirportsController } from './airports.controller';
import { FlightCatalogController } from './flight-catalog.controller';
import { FlightSeatController, FlightSeatMapController } from './flight-seat.controller';
import { FlightSeatService } from './flight-seat.service';
import { FlightsService } from './flights.service';
import { FlightStatusScheduler } from './flights.scheduler';
import { FLIGHT_BOOKINGS } from './ports/flight-bookings.port';
import { FLIGHT_INVENTORY } from './ports/flight-inventory.port';
import { REFUND } from './ports/refund.port';

/**
 * The three ports are the only place P3 touches P4/P7 data. When those lanes
 * merge, swap the `useClass` values here; nothing else in this module moves.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: Seat.name, schema: SeatSchema },
      { name: 'Airport', schema: AirportSchema },
    ]),
    AirlinesModule,
    NotificationsModule,
  ],
  controllers: [
    AirportsController,
    FlightCatalogController,
    FlightSeatMapController,
    FlightSeatController,
  ],
  providers: [
    FlightsService,
    FlightSeatService,
    FlightStatusScheduler,
    { provide: FLIGHT_INVENTORY, useClass: LocalFlightInventoryAdapter },
    { provide: FLIGHT_BOOKINGS, useClass: LocalFlightBookingsAdapter },
    { provide: REFUND, useClass: LocalRefundAdapter },
  ],
  exports: [FlightsService],
})
export class FlightsModule {}

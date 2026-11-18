import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Flight,
  FlightSchema,
} from '../../database/schemas/flight-catalog.schema';
import { AirportSchema } from '../../database/schemas/reference.schemas';
import { AirlinesModule } from '../airlines/airlines.module';
import { LocalFlightInventoryAdapter } from './adapters/local-flight-inventory.adapter';
import { AirportsController } from './airports.controller';
import { FlightCatalogController } from './flight-catalog.controller';
import { FlightsService } from './flights.service';
import { FlightStatusScheduler } from './flights.scheduler';
import { FLIGHT_INVENTORY } from './ports/flight-inventory.port';

/**
 * The inventory port is the only place P3 touches P4 data. When that lane
 * merges, swap the `useClass` value here; nothing else in this module moves.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: 'Airport', schema: AirportSchema },
    ]),
    AirlinesModule,
  ],
  controllers: [AirportsController, FlightCatalogController],
  providers: [
    FlightsService,
    FlightStatusScheduler,
    { provide: FLIGHT_INVENTORY, useClass: LocalFlightInventoryAdapter },
  ],
  exports: [FlightsService],
})
export class FlightsModule {}

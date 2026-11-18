import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthContext } from '../../common/auth/auth.decorators';
import { AppError } from '../../common/errors/app-error';
import { TimezoneService } from '../../common/timezone/timezone.service';
import { TransactionRunner } from '../../common/transactions/transaction-runner.service';
import { parseObjectId } from '../../common/validation/object-id';
import {
  Cabin,
  CabinClass,
  Flight,
  FlightDocument,
  FlightStatus,
} from '../../database/schemas/flight-catalog.schema';
import { Airport } from '../../database/schemas/reference.schemas';
import { AirlinesService } from '../airlines/airlines.service';
import { CreateCabinDto, CreateFlightDto, UpdateCabinDto } from './dto/flight.dto';
import {
  assertChronology,
  assertDistinctAirports,
  durationMinutes,
} from './flight-validation';
import { FLIGHT_INVENTORY, FlightInventoryPort } from './ports/flight-inventory.port';

export interface CabinView {
  id: string;
  cabinClass: CabinClass;
  capacity: number;
  available: number;
  held: number;
  priceMinor: number;
  freeBags: number;
  maxBagKg: number;
}

export interface FlightView {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirportId: string;
  arrivalAirportId: string;
  departureUtc: string;
  arrivalUtc: string;
  durationMin: number;
  status: FlightStatus;
  cabins: CabinView[];
}

/**
 * FLT-03/04/17/30. Every capacity move goes through FLIGHT_INVENTORY, so P4 can
 * replace the local adapter later without a counter write in this service.
 */
@Injectable()
export class FlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<FlightDocument>,
    @InjectModel('Airport') private readonly airports: Model<Airport>,
    private readonly airlines: AirlinesService,
    private readonly timezone: TimezoneService,
    private readonly transactions: TransactionRunner,
    @Inject(FLIGHT_INVENTORY) private readonly inventory: FlightInventoryPort,
  ) {}

  async create(dto: CreateFlightDto, auth: AuthContext): Promise<FlightView> {
    const airlineId = await this.airlines.ownedAirlineId(auth);
    const airline = await this.airlines.getById(airlineId);
    if (!airline.baggagePolicy) {
      throw new AppError(
        'VALIDATION_FAILED',
        'Set the airline baggage policy before creating a flight.',
        [{ field: 'baggagePolicy', issue: 'required before flight creation' }],
      );
    }

    assertDistinctAirports(dto.departureAirportId, dto.arrivalAirportId);
    const departureAirport = await this.requireAirport(dto.departureAirportId);
    const arrivalAirport = await this.requireAirport(dto.arrivalAirportId);

    const departureUtc = this.timezone.fromLocalDateTime(dto.departureLocal, departureAirport.timeZone);
    const arrivalUtc = this.timezone.fromLocalDateTime(dto.arrivalLocal, arrivalAirport.timeZone);
    assertChronology(departureUtc, arrivalUtc);

    const departureDate = dto.departureLocal.slice(0, 10);
    await this.assertNoDuplicate(
      parseObjectId(airlineId, 'airlineId'),
      dto.flightNumber,
      departureDate,
      departureAirport.timeZone,
    );

    const flight = await this.flights.create({
      airlineId: parseObjectId(airlineId, 'airlineId'),
      flightNumber: dto.flightNumber,
      departureAirportId: dto.departureAirportId,
      arrivalAirportId: dto.arrivalAirportId,
      departureUtc,
      arrivalUtc,
      durationMin: durationMinutes(departureUtc, arrivalUtc),
      status: 'scheduled',
      cabins: [],
    });

    return toFlightView(flight);
  }

  /** FLT-17 / GEN-06: public detail with each airport's local time and zone. */
  async detail(id: string) {
    const flight = await this.requireFlight(id);
    const [airline, departureAirport, arrivalAirport] = await Promise.all([
      this.airlines.getById(String(flight.airlineId)),
      this.requireAirport(flight.departureAirportId),
      this.requireAirport(flight.arrivalAirportId),
    ]);

    return {
      ...toFlightView(flight),
      airline: {
        id: airline.id,
        name: airline.name,
        code: airline.code,
        logoUrl: airline.logoUrl,
        isActive: airline.isActive,
      },
      departure: this.timezone.localPartsAt(flight.departureUtc, departureAirport.timeZone),
      arrival: this.timezone.localPartsAt(flight.arrivalUtc, arrivalAirport.timeZone),
      cancellationTiers: airline.cancellationTiers,
      baggagePolicy: airline.baggagePolicy,
    };
  }

  /** FLT-04: one cabin per class; the free allowance is copied from the airline policy. */
  async addCabin(flightId: string, dto: CreateCabinDto, auth: AuthContext): Promise<FlightView> {
    const flight = await this.requireOwnedScheduledFlight(flightId, auth);
    const airline = await this.airlines.getById(String(flight.airlineId));
    if (!airline.baggagePolicy) {
      throw new AppError(
        'VALIDATION_FAILED',
        'Set the airline baggage policy before adding cabins.',
        [{ field: 'baggagePolicy', issue: 'required before a cabin is created' }],
      );
    }
    if (flight.cabins.some((cabin) => cabin.cabinClass === dto.cabinClass)) {
      throw new AppError('DUPLICATE', 'That cabin class is already defined on this flight.', [
        { field: 'cabinClass', issue: 'one cabin per class per flight' },
      ]);
    }

    flight.cabins.push({
      cabinClass: dto.cabinClass,
      capacity: dto.capacity,
      available: dto.capacity,
      held: 0,
      priceMinor: dto.priceMinor,
      freeBags: airline.baggagePolicy.freeBags,
      maxBagKg: airline.baggagePolicy.maxBagKg,
    } as Cabin);

    await flight.save();
    return toFlightView(flight);
  }

  /**
   * FLT-05: a capacity edit is the inventory port's job; the price is a plain
   * write because it never touches counters or existing bookings.
   */
  async updateCabin(
    flightId: string,
    cabinId: string,
    dto: UpdateCabinDto,
    auth: AuthContext,
  ): Promise<FlightView> {
    const flight = await this.requireOwnedScheduledFlight(flightId, auth);
    const flightObjectId = new Types.ObjectId(String(flight._id));
    const cabinObjectId = parseObjectId(cabinId, 'cabinId');
    const cabin = flight.cabins.find((row) => row._id.equals(cabinObjectId));
    if (!cabin) throw new AppError('NOT_FOUND', 'Cabin not found.');

    if (dto.priceMinor !== undefined) {
      await this.flights
        .updateOne(
          { _id: flightObjectId, 'cabins._id': cabinObjectId },
          { $set: { 'cabins.$.priceMinor': dto.priceMinor } },
        )
        .exec();
    }

    if (dto.capacity !== undefined && dto.capacity !== cabin.capacity) {
      await this.transactions.run(async (session) => {
        await this.inventory.changeCapacity(flightObjectId, cabinObjectId, dto.capacity as number, session);
      });
    }

    return toFlightView(await this.requireFlight(flightId));
  }

  private async assertNoDuplicate(
    airlineId: Types.ObjectId,
    flightNumber: string,
    localDate: string,
    zone: string,
  ): Promise<void> {
    const { start, end } = this.timezone.toUtcRange(localDate, zone);
    const clash = await this.flights.exists({
      airlineId,
      flightNumber,
      departureUtc: { $gte: start, $lt: end },
    });
    if (clash) {
      throw new AppError('DUPLICATE', 'That flight number already exists on this departure date.', [
        { field: 'flightNumber', issue: 'unique per airline per departure date' },
      ]);
    }
  }

  private async requireAirport(code: string): Promise<Airport> {
    const airport = await this.airports.findById(code).lean<Airport>().exec();
    if (!airport) {
      throw new AppError('VALIDATION_FAILED', 'Unknown airport.', [
        { field: 'airportId', issue: `${code} is not in the airport list` },
      ]);
    }
    return airport;
  }

  private async requireFlight(id: string): Promise<FlightDocument> {
    const flight = await this.flights.findById(parseObjectId(id, 'flightId')).exec();
    if (!flight) throw new AppError('NOT_FOUND', 'Flight not found.');
    return flight;
  }

  private async requireOwnedFlight(id: string, auth: AuthContext): Promise<FlightDocument> {
    const flight = await this.requireFlight(id);
    const ownedAirlineId = await this.airlines.ownedAirlineId(auth);
    if (ownedAirlineId !== String(flight.airlineId)) {
      throw new AppError('FORBIDDEN', 'You may only manage your own flights.');
    }
    return flight;
  }

  private async requireOwnedScheduledFlight(id: string, auth: AuthContext): Promise<FlightDocument> {
    const flight = await this.requireOwnedFlight(id, auth);
    if (flight.status !== 'scheduled') {
      throw new AppError('FLIGHT_NOT_BOOKABLE', 'Only Scheduled flights can be changed.', [
        { field: 'status', issue: `flight is ${flight.status}` },
      ]);
    }
    return flight;
  }
}

export function toFlightView(flight: FlightDocument): FlightView {
  return {
    id: String(flight._id),
    airlineId: String(flight.airlineId),
    flightNumber: flight.flightNumber,
    departureAirportId: flight.departureAirportId,
    arrivalAirportId: flight.arrivalAirportId,
    departureUtc: flight.departureUtc.toISOString(),
    arrivalUtc: flight.arrivalUtc.toISOString(),
    durationMin: flight.durationMin,
    status: flight.status,
    cabins: flight.cabins.map((cabin) => ({
      id: String(cabin._id),
      cabinClass: cabin.cabinClass,
      capacity: cabin.capacity,
      available: cabin.available,
      held: cabin.held,
      priceMinor: cabin.priceMinor,
      freeBags: cabin.freeBags,
      maxBagKg: cabin.maxBagKg,
    })),
  };
}

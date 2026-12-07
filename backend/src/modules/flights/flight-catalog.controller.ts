import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentAuth, Public, Roles } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { PageQueryDto } from '../../common/pagination/pagination';
import {
  CancelFlightDto,
  CreateCabinDto,
  CreateFlightDto,
  ListOperatorFlightsQueryDto,
  UpdateCabinDto,
  UpdateFlightDto,
} from './dto/flight.dto';
import { FlightsService } from './flights.service';

/**
 * P3's catalog writes, moderator views and public detail. Literal segments are
 * declared before parameterised ones; `/seats` lives in FlightSeatMapController.
 */
@ApiTags('Flights')
@Controller('flights')
export class FlightCatalogController {
  constructor(private readonly flights: FlightsService) {}

  @Post()
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-03: create a flight from each airport local time (owning moderator)' })
  @ApiCreatedResponse({ description: 'The flight stored in UTC with its duration.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (airports, times, past departure)' })
  @ApiConflictResponse({ description: 'DUPLICATE flight number on that departure date' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  create(@Body() dto: CreateFlightDto, @CurrentAuth() auth: AuthContext) {
    return this.flights.create(dto, auth);
  }

  @Get()
  @Roles('moderator', 'admin')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-03, FLT-05, FLT-29: list flights for the owning airline moderator (or admin)' })
  @ApiOkResponse({
    description: 'Paginated flights (page size 10) with airport IANA zones and cabin inventories.',
    schema: {
      example: {
        data: [
          {
            id: '674a1f0e8b3c2a0012ab34d0',
            airlineId: '674a1f0e8b3c2a0012ab34cf',
            flightNumber: 'MS801',
            departureAirportId: 'CAI',
            arrivalAirportId: 'JFK',
            departureUtc: '2027-12-01T08:00:00.000Z',
            arrivalUtc: '2027-12-01T19:00:00.000Z',
            departureTimeZone: 'Africa/Cairo',
            arrivalTimeZone: 'America/New_York',
            durationMin: 660,
            status: 'scheduled',
            cabins: [],
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  @ApiForbiddenResponse({ description: 'FORBIDDEN' })
  listForOperator(@Query() query: ListOperatorFlightsQueryDto, @CurrentAuth() auth: AuthContext) {
    return this.flights.listForOperator(query, auth);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'FLT-17, GEN-06: public flight detail in each airport local time' })
  @ApiOkResponse({ description: 'Airline, local times with zones, cabins and cancellation tiers.' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  detail(@Param('id') id: string) {
    return this.flights.detail(id);
  }

  @Patch(':id')
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-05: edit a Scheduled flight (owning moderator)' })
  @ApiOkResponse({ description: 'The updated flight.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED (airports frozen by a booking)' })
  @ApiConflictResponse({ description: 'FLIGHT_NOT_BOOKABLE' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateFlightDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.flights.update(id, dto, auth);
  }

  @Post(':id/cabins')
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-04: add a cabin from the fixed class set (owning moderator)' })
  @ApiCreatedResponse({ description: 'The flight with its cabins.' })
  @ApiConflictResponse({ description: 'DUPLICATE class, or FLIGHT_NOT_BOOKABLE' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  addCabin(
    @Param('id') id: string,
    @Body() dto: CreateCabinDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.flights.addCabin(id, dto, auth);
  }

  @Patch(':id/cabins/:cabinId')
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-04, FLT-05: edit a cabin price or capacity (owning moderator)' })
  @ApiOkResponse({ description: 'The flight with the updated cabin.' })
  @ApiConflictResponse({ description: 'CAPACITY_BELOW_BOOKED, or FLIGHT_NOT_BOOKABLE' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  updateCabin(
    @Param('id') id: string,
    @Param('cabinId') cabinId: string,
    @Body() dto: UpdateCabinDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.flights.updateCabin(id, cabinId, dto, auth);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-06: preview or perform a flight cancellation (owning moderator)' })
  @ApiOkResponse({ description: 'Preview counts, or the performed cancellation, refunds and releases.' })
  @ApiConflictResponse({ description: 'FLIGHT_NOT_BOOKABLE' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelFlightDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.flights.cancel(id, dto.confirm, auth);
  }

  @Get(':id/bookings')
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-29: bookings for a flight with derived seatsRemaining' })
  @ApiOkResponse({ description: 'Confirmed and Cancelled bookings in { data, meta }.' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  bookings(
    @Param('id') id: string,
    @Query() query: PageQueryDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.flights.bookingsForFlight(id, query, auth);
  }

  @Get(':id/passengers/export')
  @Roles('moderator')
  @ApiCookieAuth('access')
  @ApiProduces('text/csv')
  @ApiOperation({ summary: 'FLT-29: export the passenger list as CSV (owning moderator)' })
  @ApiOkResponse({ description: 'Raw CSV with Content-Disposition; not a JSON envelope.' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owning moderator)' })
  exportPassengers(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
    @Res() response: Response,
  ) {
    return this.flights.exportPassengers(id, auth, response);
  }
}

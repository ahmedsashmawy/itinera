import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentAuth, Public, Roles } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { CreateCabinDto, CreateFlightDto, UpdateCabinDto } from './dto/flight.dto';
import { FlightsService } from './flights.service';

/**
 * P3's catalog writes and public detail. Literal segments are declared before
 * parameterised ones.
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

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'FLT-17, GEN-06: public flight detail in each airport local time' })
  @ApiOkResponse({ description: 'Airline, local times with zones, cabins and cancellation tiers.' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  detail(@Param('id') id: string) {
    return this.flights.detail(id);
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
}

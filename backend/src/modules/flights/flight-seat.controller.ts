import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentAuth, Public } from '../../common/auth/auth.decorators';
import type { AuthContext } from '../../common/auth/auth.decorators';
import { AssignSeatDto } from './dto/seat.dto';
import { FlightSeatService } from './flight-seat.service';

/** FLT-28 (bonus): the public map, derived from each cabin's capacity. */
@ApiTags('Flights')
@Controller('flights')
export class FlightSeatMapController {
  constructor(private readonly seats: FlightSeatService) {}

  @Public()
  @Get(':id/seats')
  @ApiOperation({ summary: 'FLT-28: public seat map with assigned seats marked' })
  @ApiOkResponse({ description: 'Each cabin with its generated seats and assignment flags.' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  map(@Param('id') id: string) {
    return this.seats.seatMap(id);
  }
}

/** FLT-28 (bonus): the assignment route belongs to P4's booking resource. */
@ApiTags('Flights')
@Controller('flight-bookings')
export class FlightSeatController {
  constructor(private readonly seats: FlightSeatService) {}

  @Patch(':id/seat')
  @ApiCookieAuth('access')
  @ApiOperation({ summary: 'FLT-28: assign a seat to one passenger (owner or admin)' })
  @ApiOkResponse({ description: 'The booking with the passenger seat number.' })
  @ApiConflictResponse({ description: 'DUPLICATE seat' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN (not the owner or an admin)' })
  assign(
    @Param('id') id: string,
    @Body() dto: AssignSeatDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.seats.assignSeat(id, dto, auth);
  }
}

import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { Public } from '../../common/auth/auth.decorators';
import { SearchFlightsQueryDto } from './dto/search-flights.dto';
import { FlightSearchService } from './flight-search.service';

/**
 * FLT-11, FLT-12, FLT-15 — `GET /api/flights/search`.
 * Public and cookie-free (`api-conventions.md` 7); the service owns the rules.
 */
@ApiTags('Flights')
@Controller('flights')
export class FlightsController {
  constructor(private readonly searchService: FlightSearchService) {}

  @Public()
  @Get('search')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Search scheduled flights by route, local departure date and seats (FLT-11, FLT-12, FLT-15)',
  })
  @ApiOkResponse({
    description:
      'Priced cabins for the outbound leg; with returnDate, returnData and returnMeta sit beside data and meta.',
    schema: {
      example: {
        data: [
          {
            flightId: '66f1a0c2b1d4e5f6a7b8c9d0',
            airlineId: '66f1a0c2b1d4e5f6a7b8c9d1',
            airlineName: 'EgyptAir',
            flightNumber: 'MS-701',
            departureAirportId: 'CAI',
            arrivalAirportId: 'DXB',
            departureUtc: '2026-12-01T08:30:00.000Z',
            arrivalUtc: '2026-12-01T12:05:00.000Z',
            durationMin: 215,
            timeZone: 'Africa/Cairo',
            cabins: [
              {
                cabinId: '66f1a0c2b1d4e5f6a7b8c9d2',
                cabinClass: 'economy',
                priceMinor: 24500,
                available: 40,
                freeBags: 1,
                maxBagKg: 23,
              },
            ],
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  search(@Query() query: SearchFlightsQueryDto) {
    return this.searchService.search(query);
  }
}

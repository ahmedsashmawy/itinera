import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

import { Public } from '../../common/auth/auth.decorators';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { SearchHotelsQueryDto, StayDatesQueryDto } from '../dto/search-hotels.dto';
import { HotelSearchService } from './hotel-search.service';

/**
 * Public hotel search and room availability (P6). Shares the `/api/hotels` prefix
 * with P5's catalog controller: `hotels/search` resolves here only because
 * HotelBookingsModule is imported before HotelsModule (api-conventions.md 12),
 * otherwise P5's `hotels/:id` would take it as an id.
 */
@ApiTags('Hotels')
@Controller('hotels')
export class HotelSearchController {
  constructor(private readonly search: HotelSearchService) {}

  @Public()
  @Get('search')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'HTL-11, HTL-12: search hotels by city or country, dates, guests and rooms',
    description:
      'Public. A hotel qualifies when it is active and has enough rooms free for every night of the stay to hold the guests. ' +
      '`priceMinor` is the nightly price of its cheapest qualifying room; `minPriceMinor`/`maxPriceMinor` filter on it, inclusive. ' +
      '`minRating` excludes unrated hotels. Sort by `price` (default ascending) or `rating` (default descending). 10 per page.',
  })
  @ApiOkResponse({
    description: '`{ data, meta }`: id, name, cityId, countryCode, photo, ratingAvg, ratingCount, priceMinor, freeRoomCount per hotel.',
  })
  @ApiBadRequestResponse({
    description: 'VALIDATION_FAILED: no cityId or countryCode, bad or past dates, checkOut not after checkIn, min price above max',
  })
  searchHotels(@Query() query: SearchHotelsQueryDto) {
    return this.search.searchHotels(query);
  }

  @Public()
  @Get(':id/rooms/available')
  @ApiOperation({
    summary: 'HTL-15: rooms of a hotel free for every night of the stay',
    description: 'Public. A room free on only some nights is not listed; a lapsed hold does not hide a room. Cheapest first, 10 per page.',
  })
  @ApiOkResponse({ description: '`{ data, meta }`: id, roomNumber, type, beds, maxOccupancy, pricePerNightMinor, totalStayPriceMinor.' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED: bad or past dates, checkOut not after checkIn, bad id' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND: no such hotel, or it is deactivated' })
  availableRooms(@Param('id', ParseObjectIdPipe) id: string, @Query() query: StayDatesQueryDto) {
    return this.search.availableRooms(id, query.checkIn, query.checkOut, query.page);
  }
}

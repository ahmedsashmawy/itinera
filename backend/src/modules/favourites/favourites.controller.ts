import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { AuthContext, CurrentAuth, Roles } from '../../common/auth/auth.decorators';
import { ParseObjectIdPipe } from '../../common/validation/parse-object-id.pipe';
import { CreateFavouriteDto, ListFavouritesQueryDto } from './dto/favourite.dto';
import { FavouritesService } from './favourites.service';

@ApiTags('Favourites')
@ApiCookieAuth('access')
@Roles('user')
@Controller('favourites')
export class FavouritesController {
  constructor(private readonly favourites: FavouritesService) {}

  @Get()
  @ApiOperation({ summary: 'BON-02: list saved hotels and public itineraries' })
  @ApiOkResponse({
    description: 'Paginated saved favourites (page size 10).',
    schema: {
      example: {
        data: [
          {
            id: '674a1f0e8b3c2a0012ab34e0',
            targetType: 'hotel',
            targetId: '674a1f0e8b3c2a0012ab34cd',
            target: {
              name: 'Nile View Hotel',
              cityId: 'cairo',
              countryCode: 'EG',
              starClass: 5,
              ratingAvg: 4.5,
              photo: '/uploads/seed/hotel.png',
            },
            createdAt: '2026-12-07T18:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    },
  })
  list(@CurrentAuth() auth: AuthContext, @Query() query: ListFavouritesQueryDto) {
    return this.favourites.list(auth.userId, query);
  }

  @Post()
  @ApiOperation({ summary: 'BON-02: save a hotel or public itinerary to favourites' })
  @ApiCreatedResponse({
    description: 'The saved favourite with its hydrated summary.',
    schema: {
      example: {
        id: '674a1f0e8b3c2a0012ab34e0',
        targetType: 'hotel',
        targetId: '674a1f0e8b3c2a0012ab34cd',
        target: {
          name: 'Nile View Hotel',
          cityId: 'cairo',
          countryCode: 'EG',
          starClass: 5,
          ratingAvg: 4.5,
          photo: '/uploads/seed/hotel.png',
        },
        createdAt: '2026-12-07T18:00:00.000Z',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED' })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  @ApiConflictResponse({ description: 'DUPLICATE' })
  create(@CurrentAuth() auth: AuthContext, @Body() dto: CreateFavouriteDto) {
    return this.favourites.create(auth.userId, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'BON-02: remove a saved favourite' })
  @ApiOkResponse({
    description: 'Favourite removed.',
    schema: { example: { id: '674a1f0e8b3c2a0012ab34e0', deleted: true } },
  })
  @ApiNotFoundResponse({ description: 'NOT_FOUND' })
  remove(@CurrentAuth() auth: AuthContext, @Param('id', ParseObjectIdPipe) id: string) {
    return this.favourites.remove(auth.userId, id);
  }
}

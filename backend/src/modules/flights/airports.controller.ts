import { Controller, Get, Query } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Model } from 'mongoose';
import { Public } from '../../common/auth/auth.decorators';
import { PageQueryDto, paginate } from '../../common/pagination/pagination';
import { Airport } from '../../database/schemas/reference.schemas';

/**
 * FLT-02 / GEN-06. Airports are P1's seeded reference rows and read-only here.
 * The IANA `timeZone` is the CSV value and the only zone a flight may use.
 */
@ApiTags('Flights')
@Controller('airports')
export class AirportsController {
  constructor(@InjectModel('Airport') private readonly airports: Model<Airport>) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'FLT-02: list airports with their IANA time zones' })
  @ApiQuery({ name: 'page', required: false, example: 1, description: 'Starts at 1; page size is 10.' })
  @ApiOkResponse({ description: 'Paged airports in the shared { data, meta } envelope.' })
  list(@Query() query: PageQueryDto) {
    return paginate(this.airports, {}, query.page, { _id: 1 });
  }
}

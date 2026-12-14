import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/auth/auth.decorators';
import { PageQueryDto } from '../../common/pagination/pagination';
import { ReferenceConfigDto } from './dto/reference-config.dto';
import { ReferenceService } from './reference.service';

@ApiTags('Reference')
@Controller('reference')
export class ReferenceController {
  constructor(private readonly reference: ReferenceService) {}

  @Public()
  @Get('countries')
  @ApiOperation({ summary: 'List countries from the seeded CSV (GEN-12)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiOkResponse({
    description: 'Countries, keyed by their CSV code.',
    schema: {
      example: {
        data: [{ _id: 'EG', name: 'Egypt', currency: 'EGP' }],
        meta: { page: 1, limit: 10, total: 8, totalPages: 1 },
      },
    },
  })
  countries(@Query() query: PageQueryDto) {
    return this.reference.listCountries(query.page);
  }

  @Public()
  @Get('cities')
  @ApiOperation({ summary: 'List cities from the seeded CSV (GEN-12)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiOkResponse({
    description: 'Cities, keyed by their CSV id.',
    schema: {
      example: {
        data: [{ _id: 'cairo', name: 'Cairo', countryCode: 'EG' }],
        meta: { page: 1, limit: 10, total: 8, totalPages: 1 },
      },
    },
  })
  cities(@Query() query: PageQueryDto) {
    return this.reference.listCities(query.page);
  }

  @Public()
  @Get('currencies')
  @ApiOperation({ summary: 'List supported currencies and their minor-unit exponent (GEN-12)' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiOkResponse({
    description: 'Distinct currency codes in Countries.csv. JPY has exponent 0, the rest 2.',
    schema: {
      example: {
        data: [
          { code: 'AED', exponent: 2 },
          { code: 'JPY', exponent: 0 },
        ],
        meta: { page: 1, limit: 10, total: 7, totalPages: 1 },
      },
    },
  })
  currencies(@Query() query: PageQueryDto) {
    return this.reference.listCurrencies(query.page);
  }

  @Public()
  @Get('config')
  @ApiOperation({ summary: 'Platform currency used for every price and amount (GEN-12)' })
  @ApiOkResponse({ type: ReferenceConfigDto, description: 'Public platform configuration.' })
  config(): ReferenceConfigDto {
    return this.reference.getConfig();
  }
}

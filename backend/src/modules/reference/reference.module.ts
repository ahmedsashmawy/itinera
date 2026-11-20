import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  AirportSchema,
  AttractionSchema,
  CitySchema,
  CountrySchema,
} from '../../database/schemas/reference.schemas';
import { CurrencyService } from './currency.service';
import { ReferenceController } from './reference.controller';
import { ReferenceService } from './reference.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: 'Country', schema: CountrySchema },
      { name: 'City', schema: CitySchema },
      { name: 'Airport', schema: AirportSchema },
      { name: 'Attraction', schema: AttractionSchema },
    ]),
  ],
  controllers: [ReferenceController],
  providers: [ReferenceService, CurrencyService],
  exports: [ReferenceService, CurrencyService],
})
export class ReferenceModule {}
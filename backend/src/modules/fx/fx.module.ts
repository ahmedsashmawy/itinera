import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ExchangeRateSchema } from '../../database/schemas/exchange-rate.schema';
import { ReferenceModule } from '../reference/reference.module';
import { FxScheduler } from './fx.scheduler';
import { FxService } from './fx.service';

/**
 * P1 builds the FX cache and its lease; P8 owns GET /api/reference/exchange-rates
 * and consumes this service (ITN-18) instead of building a second cache.
 */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: 'ExchangeRate', schema: ExchangeRateSchema }]),
    ReferenceModule,
  ],
  providers: [FxService, FxScheduler],
  exports: [FxService],
})
export class FxModule {}
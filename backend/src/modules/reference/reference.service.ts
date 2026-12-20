import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Paginated,
  paginate,
  paginateArray,
} from '../../common/pagination/pagination';
import { platformCurrency } from '../../config/env';
import { City, Country } from '../../database/schemas/reference.schemas';
import { CurrencyService } from './currency.service';
import { ReferenceConfigDto } from './dto/reference-config.dto';

export interface CurrencyEntry {
  code: string;
  exponent: number;
}

/** Public reference reads (GEN-12). Page size stays 10 like every other list. */
@Injectable()
export class ReferenceService {
  constructor(
    @InjectModel('Country') private readonly countries: Model<Country>,
    @InjectModel('City') private readonly cities: Model<City>,
    private readonly currencies: CurrencyService,
    private readonly config: ConfigService,
  ) {}

  listCountries(page?: number): Promise<Paginated<Country>> {
    return paginate(this.countries, {}, page, { name: 1 });
  }

  listCities(page?: number): Promise<Paginated<City>> {
    return paginate(this.cities, {}, page, { name: 1 });
  }

  async listCurrencies(page?: number): Promise<Paginated<CurrencyEntry>> {
    const codes = await this.currencies.getSupportedCodes();
    const entries = codes.map((code) => ({ code, exponent: this.currencies.exponentOf(code) }));
    return paginateArray(entries, page);
  }

  /** Public configuration every client needs before it renders an amount. */
  getConfig(): ReferenceConfigDto {
    return {
      platformCurrency: platformCurrency(this.config),
    };
  }
}

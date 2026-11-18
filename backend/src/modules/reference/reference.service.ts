import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Paginated,
  paginate,
  paginateArray,
} from '../../common/pagination/pagination';
import { Airport, Attraction, City, Country } from '../../database/schemas/reference.schemas';
import { CurrencyService } from './currency.service';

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
    @InjectModel('Airport') private readonly airports: Model<Airport>,
    @InjectModel('Attraction') private readonly attractions: Model<Attraction>,
    private readonly currencies: CurrencyService,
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

  /** P3's airports module owns the route; the collection is seeded here. */
  listAirports(): Promise<Airport[]> {
    return this.airports.find().sort({ _id: 1 }).lean<Airport[]>().exec();
  }

  listAttractions(): Promise<Attraction[]> {
    return this.attractions.find().sort({ _id: 1 }).lean<Attraction[]>().exec();
  }
}
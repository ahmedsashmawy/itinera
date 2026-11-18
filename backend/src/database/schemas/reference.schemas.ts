import { Schema } from 'mongoose';

/**
 * Reference collections - docs/PLAN.md section 3 and GEN-12.
 * The CSV natural key is the string _id, so `EG`, `cairo`, `CAI` and `att-1`
 * are stable across re-seeds and every other collection can reference them.
 */
export interface Country {
  _id: string;
  name: string;
  currency: string;
}

export interface City {
  _id: string;
  name: string;
  countryCode: string;
}

export interface Airport {
  _id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}

export interface Attraction {
  _id: string;
  name: string;
  cityId: string;
}

export const CountrySchema = new Schema<Country>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    currency: { type: String, required: true },
  },
  { collection: 'countries', versionKey: false },
);

export const CitySchema = new Schema<City>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    countryCode: { type: String, required: true },
  },
  { collection: 'cities', versionKey: false },
);

export const AirportSchema = new Schema<Airport>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    cityId: { type: String, required: true },
    countryCode: { type: String, required: true },
    timeZone: { type: String, required: true },
  },
  { collection: 'airports', versionKey: false },
);

export const AttractionSchema = new Schema<Attraction>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    cityId: { type: String, required: true },
  },
  { collection: 'attractions', versionKey: false },
);
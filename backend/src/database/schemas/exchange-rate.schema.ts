import { Schema } from 'mongoose';

/**
 * exchange_rates - docs/design/data-model.md section 18. One row per date and
 * base currency; `rates` maps a supported code to its rate against the base.
 */
export interface ExchangeRate {
  date: string;
  base: string;
  rates: Record<string, number>;
  fetchedAt: Date;
}

export const ExchangeRateSchema = new Schema<ExchangeRate>(
  {
    date: { type: String, required: true },
    base: { type: String, required: true },
    rates: { type: Map, of: Number, required: true },
    fetchedAt: { type: Date, required: true },
  },
  { collection: 'exchange_rates', versionKey: false },
);

ExchangeRateSchema.index({ date: 1, base: 1 }, { unique: true });
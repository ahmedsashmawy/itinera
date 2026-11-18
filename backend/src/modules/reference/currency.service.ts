import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { Country } from '../../database/schemas/reference.schemas';
import {
  convertMinorUnits,
  exponentOf,
  formatMinor,
  fromMinor,
  minorFactor,
  toMinor,
} from './currency.math';

const CACHE_TTL_MS = 60_000;

/**
 * The supported-currency list is the distinct currency codes in Countries.csv
 * (GEN-12, PLAN.md section 6). Validation elsewhere asks this service, never a
 * local array.
 */
@Injectable()
export class CurrencyService {
  private cache?: { codes: string[]; loadedAt: number };

  constructor(@InjectModel('Country') private readonly countries: Model<Country>) {}

  async getSupportedCodes(): Promise<string[]> {
    const now = Date.now();
    if (this.cache && now - this.cache.loadedAt < CACHE_TTL_MS) {
      return this.cache.codes;
    }
    const codes = (await this.countries.distinct('currency').exec())
      .filter((code): code is string => typeof code === 'string' && code.length > 0)
      .map((code) => code.toUpperCase())
      .sort();
    const unique = [...new Set(codes)];
    // Never cache an empty list so seeding in the same process takes effect immediately.
    if (unique.length > 0) {
      this.cache = { codes: unique, loadedAt: now };
    }
    return unique;
  }

  async isSupported(code: string): Promise<boolean> {
    if (typeof code !== 'string' || code.trim() === '') return false;
    const codes = await this.getSupportedCodes();
    return codes.includes(code.trim().toUpperCase());
  }

  async assertSupported(code: string, field = 'currency'): Promise<string> {
    const normalised = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (!(await this.isSupported(normalised))) {
      throw new AppError('INVALID_CURRENCY', 'That currency is not supported.', [
        { field, issue: `"${code}" is not in the supported currency list` },
      ]);
    }
    return normalised;
  }

  exponentOf(code: string): number {
    return exponentOf(code);
  }

  minorFactor(code: string): number {
    return minorFactor(code);
  }

  toMinor(amount: string, code: string): number {
    return toMinor(amount, code);
  }

  fromMinor(amountMinor: number, code: string): string {
    return fromMinor(amountMinor, code);
  }

  format(amountMinor: number, code: string): string {
    return formatMinor(amountMinor, code);
  }

  convertMinor(amountMinor: number, fromCode: string, toCode: string, rate: number): number {
    return convertMinorUnits(amountMinor, fromCode, toCode, rate);
  }

  invalidate(): void {
    this.cache = undefined;
  }
}

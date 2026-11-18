import { Types } from 'mongoose';

import { HotelFailure } from './hotel-failure';

export function toObjectId(value: Types.ObjectId | string, field: string): Types.ObjectId {
  if (value instanceof Types.ObjectId) return value;
  if (typeof value !== 'string' || !Types.ObjectId.isValid(value) || value.length !== 24) {
    throw HotelFailure.validation(field, 'must be a 24-character hex id');
  }
  return new Types.ObjectId(value);
}

const DUPLICATE_KEY = 11000;

/** A duplicate-key error, optionally on a given field, from a single write or a bulk insert. */
export function isDuplicateKey(err: unknown, field?: string): boolean {
  const e = err as {
    code?: number;
    keyPattern?: Record<string, unknown>;
    writeErrors?: Array<{ code?: number; err?: { code?: number } }>;
  };
  if (e?.code === DUPLICATE_KEY) return field === undefined || (e.keyPattern !== undefined && field in e.keyPattern);
  return (
    field === undefined &&
    (e?.writeErrors ?? []).some((w) => w.code === DUPLICATE_KEY || w.err?.code === DUPLICATE_KEY)
  );
}

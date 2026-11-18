import { Types } from 'mongoose';
import { AppError } from '../errors/app-error';

/**
 * Validates a 24-character hex ObjectId string (or accepts an existing ObjectId)
 * before Mongoose attempts a cast.
 */
export function parseObjectId(value: Types.ObjectId | string, field = 'id'): Types.ObjectId {
  if (value instanceof Types.ObjectId) return value;
  if (typeof value !== 'string' || !Types.ObjectId.isValid(value) || String(new Types.ObjectId(value)) !== value) {
    throw new AppError('VALIDATION_FAILED', 'That identifier is not valid.', [
      { field, issue: 'must be a 24-character hex ObjectId' },
    ]);
  }
  return new Types.ObjectId(value);
}

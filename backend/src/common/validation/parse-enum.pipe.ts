import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';

import { AppError } from '../errors/app-error';

/**
 * A path parameter constrained to a closed literal list (`:type` on GEN-10's content
 * routes and ACC-15's provider routes). A miss is a 400 VALIDATION_FAILED with a
 * field-level detail, never an empty 404 from a lookup.
 */
@Injectable()
export class ParseEnumParamPipe<T extends string> implements PipeTransform<string, T> {
  constructor(
    private readonly allowed: readonly T[],
    private readonly field: string,
  ) {}

  transform(value: string, metadata: ArgumentMetadata): T {
    if (!this.allowed.includes(value as T)) {
      throw new AppError('VALIDATION_FAILED', 'That path value is not allowed.', [
        {
          field: this.field || metadata.data || 'value',
          issue: `must be one of: ${this.allowed.join(', ')}`,
        },
      ]);
    }
    return value as T;
  }
}

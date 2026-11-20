import { ValidationError } from 'class-validator';
import { AppError } from '../errors/app-error';

interface Detail {
  field: string;
  issue: string;
}

/**
 * ValidationPipe's exceptionFactory: one VALIDATION_FAILED body with a
 * field-level detail per failed constraint (GEN-02).
 */
export function validationExceptionFactory(errors: ValidationError[]): AppError {
  const details = flatten(errors);
  return new AppError('VALIDATION_FAILED', 'The request is invalid.', details);
}

function flatten(errors: ValidationError[], parent = ''): Detail[] {
  const details: Detail[] = [];

  for (const error of errors) {
    const field = parent ? `${parent}.${error.property}` : error.property;
    for (const issue of Object.values(error.constraints ?? {})) {
      details.push({ field, issue });
    }
    if (error.children && error.children.length > 0) {
      details.push(...flatten(error.children, field));
    }
  }

  return details;
}
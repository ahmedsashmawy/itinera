import { ArgumentMetadata, Injectable, PipeTransform, ValidationPipe } from '@nestjs/common';
import { validationExceptionFactory } from './validation';

/**
 * api-conventions.md section 5: an unknown query parameter is ignored
 * (whitelist), while a request body rejects unknown fields
 * (forbidNonWhitelisted). One global pipe, two policies.
 */
@Injectable()
export class AppValidationPipe implements PipeTransform {
  private readonly strict = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: validationExceptionFactory,
  });

  private readonly lenient = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: false,
    transform: true,
    exceptionFactory: validationExceptionFactory,
  });

  transform(value: unknown, metadata: ArgumentMetadata): Promise<unknown> {
    return metadata.type === 'query'
      ? this.lenient.transform(value, metadata)
      : this.strict.transform(value, metadata);
  }
}
import { ERROR_STATUS, ErrorCode } from './error-codes';

/**
 * The only error type a module raises. It carries the machine code, a human
 * sentence and the optional details array; ErrorFilter decides the HTTP status
 * and the envelope.
 */
export class AppError extends Error {
  readonly statusCode: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: unknown[] = [],
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = ERROR_STATUS[code];
  }
}
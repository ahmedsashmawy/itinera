import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { AppError } from '../../src/common/errors/app-error';
import { ErrorFilter } from '../../src/common/filters/error.filter';

function createFilterHost(url = '/api/test?foo=bar') {
  const replies: Array<{ body: Record<string, unknown>; status: number }> = [];
  const httpAdapter = {
    reply: (_res: unknown, body: Record<string, unknown>, status: number) => {
      replies.push({ body, status });
    },
  };
  const filter = new ErrorFilter({ httpAdapter } as unknown as HttpAdapterHost);
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'POST', originalUrl: url, url }),
      getResponse: () => ({}),
    }),
  } as unknown as ArgumentsHost;

  return { filter, host, replies };
}

describe('ErrorFilter', () => {
  it('serialises AppError and strips query strings from path', () => {
    const { filter, host, replies } = createFilterHost('/api/users/me?page=2');
    filter.catch(new AppError('INVALID_CURRENCY', 'Bad currency.', [{ field: 'currency', issue: 'unknown' }]), host);

    expect(replies[0].status).toBe(400);
    expect(replies[0].body).toMatchObject({
      statusCode: 400,
      error: 'INVALID_CURRENCY',
      message: 'Bad currency.',
      details: [{ field: 'currency', issue: 'unknown' }],
      path: '/api/users/me',
    });
  });

  it('recognises other modules typed failures carrying { code, details }', () => {
    const { filter, host, replies } = createFilterHost('/api/flight-bookings/hold');
    const foreignFailure = Object.assign(new Error('Only 3 seats remain.'), {
      code: 'INSUFFICIENT_SEATS',
      details: [{ cabinId: 'c1', available: 3 }],
    });

    filter.catch(foreignFailure, host);
    expect(replies[0].status).toBe(409);
    expect(replies[0].body).toMatchObject({
      statusCode: 409,
      error: 'INSUFFICIENT_SEATS',
      message: 'Only 3 seats remain.',
      details: [{ cabinId: 'c1', available: 3 }],
    });
  });

  it('injects the requested path on AUTH_REQUIRED if details are empty', () => {
    const { filter, host, replies } = createFilterHost('/api/itineraries?page=1');
    filter.catch({ code: 'AUTH_REQUIRED', message: 'Login required.', details: [] }, host);

    expect(replies[0].status).toBe(401);
    expect(replies[0].body.details).toEqual([{ path: '/api/itineraries' }]);
  });

  it('maps Mongo duplicate-key, Mongoose validation, malformed JSON and HttpException', () => {
    const dup = createFilterHost('/api/auth/register');
    dup.filter.catch({ code: 11000, keyPattern: { email: 1 } }, dup.host);
    expect(dup.replies[0].status).toBe(409);
    expect(dup.replies[0].body).toMatchObject({
      error: 'DUPLICATE',
      details: [{ field: 'email', issue: 'already in use' }],
    });

    const validation = createFilterHost('/api/hotels');
    const validationErr = Object.assign(new Error('Validation failed'), {
      name: 'ValidationError',
      errors: { name: { message: 'Path `name` is required.' } },
    });
    validation.filter.catch(validationErr, validation.host);
    expect(validation.replies[0].status).toBe(400);
    expect(validation.replies[0].body).toMatchObject({
      error: 'VALIDATION_FAILED',
      details: [{ field: 'name', issue: 'Path `name` is required.' }],
    });

    const malformed = createFilterHost('/api/auth/login');
    malformed.filter.catch(Object.assign(new SyntaxError('Unexpected token'), { status: 400 }), malformed.host);
    expect(malformed.replies[0].status).toBe(400);
    expect(malformed.replies[0].body.error).toBe('VALIDATION_FAILED');

    const http = createFilterHost('/api/bad');
    http.filter.catch(new BadRequestException('Bad input'), http.host);
    expect(http.replies[0].status).toBe(400);
    expect(http.replies[0].body.error).toBe('VALIDATION_FAILED');
  });

  it('returns 500 INTERNAL without leaking error internals for unknown exceptions', () => {
    const { filter, host, replies } = createFilterHost('/api/boom');
    filter.catch(new Error('secret database connection string leaked'), host);

    expect(replies[0].status).toBe(500);
    expect(replies[0].body.error).toBe('INTERNAL');
    expect(replies[0].body.message).not.toContain('secret');
  });
});

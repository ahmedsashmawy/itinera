import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Correlation id shared by every layer of one request (GEN-11). Callers may
 * supply their own id so a frontend or proxy log can be joined to ours; the
 * value is echoed back on the response either way.
 */
export const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Only safe, printable ASCII is accepted from the caller: letters, digits,
 * dot, underscore and hyphen, 1-128 characters. Anything else (CR/LF, spaces,
 * control characters, oversized values) is replaced, so a hostile header can
 * never forge or split a log line.
 */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

const httpLogger = new Logger('HTTP');

export type RequestWithId = Request & { requestId?: string };

/**
 * First middleware in the chain: assigns the request id, echoes it, and emits
 * one structured access-log line when the response finishes. Method, path,
 * status and duration only — never bodies, cookies, headers, query strings or
 * tokens, which may carry credentials.
 */
export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const requestId =
    typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  (req as RequestWithId).requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    if (process.env.NODE_ENV === 'test') return;
    const durationMs = Math.round(Number(process.hrtime.bigint() - start) / 1e4) / 100;
    httpLogger.log(
      JSON.stringify({
        requestId,
        method: req.method,
        path: (req.originalUrl ?? req.url).split('?')[0],
        statusCode: res.statusCode,
        durationMs,
      }),
    );
  });

  next();
}

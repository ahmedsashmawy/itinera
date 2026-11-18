import type { Request } from 'express';

/** Safely reads an HTTP cookie from a cookie-parser request without unsafe casts. */
export function readCookie(request: Request, name: string): string | undefined {
  if (!hasCookieBag(request)) return undefined;
  const value = request.cookies[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function hasCookieBag(request: Request): request is Request & { cookies: Record<string, unknown> } {
  if (typeof request !== 'object' || request === null || !('cookies' in request)) {
    return false;
  }
  const cookies = (request as { cookies?: unknown }).cookies;
  return typeof cookies === 'object' && cookies !== null;
}

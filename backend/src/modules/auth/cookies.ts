import type { CookieOptions, Request, Response } from 'express';
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  REFRESH_COOKIE,
  REFRESH_TTL_SECONDS,
} from '../../common/auth/session-tokens.service';

export { readCookie } from '../../common/auth/http-cookies';

/**
 * ADR-0006: two httpOnly cookies, SameSite=Lax, Secure outside local
 * development (NODE_ENV=production; tests run over http on localhost).
 * The access cookie uses Path=/ so Next.js SSR page navigations carry it to
 * server components via BFF forwarding; the refresh cookie stays scoped to
 * /api/auth so it is only sent on refresh and logout.
 */
const ACCESS_PATH = '/';
const REFRESH_PATH = '/api/auth';

function baseOptions(path: string, maxAgeSeconds: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path,
    maxAge: maxAgeSeconds * 1000,
  };
}

export function setAuthCookies(response: Response, accessToken: string, refreshToken: string): void {
  response.cookie(ACCESS_COOKIE, accessToken, baseOptions(ACCESS_PATH, ACCESS_TTL_SECONDS));
  response.cookie(REFRESH_COOKIE, refreshToken, baseOptions(REFRESH_PATH, REFRESH_TTL_SECONDS));
}

export function refreshAccessCookie(response: Response, accessToken: string): void {
  response.cookie(ACCESS_COOKIE, accessToken, baseOptions(ACCESS_PATH, ACCESS_TTL_SECONDS));
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(ACCESS_COOKIE, { ...baseOptions(ACCESS_PATH, 0), maxAge: undefined });
  response.clearCookie(REFRESH_COOKIE, { ...baseOptions(REFRESH_PATH, 0), maxAge: undefined });
}

export function requestContext(request: Request): { ip?: string; userAgent?: string } {
  const forwarded = request.headers['x-forwarded-for'];
  const ip =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ??
    request.ip ??
    request.socket?.remoteAddress;
  return { ip, userAgent: request.headers['user-agent'] };
}

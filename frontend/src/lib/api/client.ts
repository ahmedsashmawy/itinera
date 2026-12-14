import createClient from 'openapi-fetch';
import type { paths } from './schema';
import { ApiRequestError, type ApiErrorEnvelope } from './types';

/**
 * Typed OpenAPI client targeting same-origin Next.js rewrites (`/api/...`).
 * Cookies flow automatically via `credentials: 'include'`.
 */
export const apiClient = createClient<paths>({
  baseUrl: '',
  credentials: 'include',
});

const NO_REFRESH_PATHS = new Set([
  '/api/auth/me',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
]);

let inflightRefresh: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (!inflightRefresh) {
    inflightRefresh = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

/**
 * Browser fetch wrapper over same-origin `/api/...`:
 * - Serializes JSON request bodies cleanly
 * - Retries once via `POST /api/auth/refresh` on `401 AUTH_REQUIRED` (except `/api/auth/*`)
 * - Throws structured `ApiRequestError` carrying `status`, `code`, and `details[]`
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const pathWithoutQuery = normalizedPath.split('?')[0];
  const skipRefresh = NO_REFRESH_PATHS.has(pathWithoutQuery);

  const send = () => {
    const headers = new Headers(init.headers);
    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(normalizedPath, {
      ...init,
      headers,
      credentials: 'include',
    });
  };

  let response = await send();
  if (response.status === 401 && !skipRefresh) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await send();
    }
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const envelope = (payload as Partial<ApiErrorEnvelope> | null) ?? {};
    throw new ApiRequestError({
      statusCode: envelope.statusCode ?? response.status,
      error: envelope.error ?? (response.status === 401 ? 'AUTH_REQUIRED' : 'INTERNAL'),
      message: envelope.message ?? (response.statusText || 'Request failed.'),
      details: envelope.details ?? [],
      timestamp: envelope.timestamp,
      path: envelope.path,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return payload as T;
}

import { cookies } from 'next/headers';
import type { ApiErrorEnvelope, PagedResponse } from './types';

function backendBaseUrl(): string {
  return (process.env.BACKEND_INTERNAL_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export interface ServerFetchResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: ApiErrorEnvelope | null;
}

/**
 * ADR-0008 (SSR routes): Forward incoming browser `httpOnly` cookies explicitly
 * to the NestJS backend with `cache: 'no-store'`. Never call this from public
 * ISR pages (`/blog/[id]`, `/authors/[id]`, `/itineraries/public/[id]`), because
 * reading `cookies()` forces dynamic rendering.
 */
export async function serverApiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<ServerFetchResult<T>> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const headers = new Headers(init.headers);
  if (cookieHeader) {
    headers.set('cookie', cookieHeader);
  }
  if (!headers.has('accept')) {
    headers.set('accept', 'application/json');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  try {
    const response = await fetch(`${backendBaseUrl()}${normalizedPath}`, {
      ...init,
      headers,
      cache: 'no-store',
    });

    const contentType = response.headers.get('content-type') ?? '';
    const isJson = contentType.includes('application/json');
    const payload = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
        error: (payload as ApiErrorEnvelope | null) ?? {
          statusCode: response.status,
          error: response.status === 401 ? 'AUTH_REQUIRED' : 'INTERNAL',
          message: response.statusText || 'Request failed.',
          details: [],
        },
      };
    }

    return {
      ok: true,
      status: response.status,
      data: payload as T,
      error: null,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      data: null,
      error: {
        statusCode: 503,
        error: 'INTERNAL',
        message: 'The backend service is temporarily unavailable.',
        details: [],
      },
    };
  }
}

/**
 * ADR-0009 (ISR routes): Cookie-free fetch with explicit `revalidate` for
 * public showcase pages. Returns `null` cleanly if backend is offline during
 * static build pre-rendering.
 */
export async function publicIsrFetch<T>(
  path: string,
  revalidateSeconds = 60,
): Promise<T | null> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  try {
    const response = await fetch(`${backendBaseUrl()}${normalizedPath}`, {
      headers: { accept: 'application/json' },
      next: { revalidate: revalidateSeconds },
    });
    if (!response.ok) return null;
    return (await response.json().catch(() => null)) as T | null;
  } catch {
    return null;
  }
}

/** Cookie-free ISR helper that iterates all pages (`PAGE_SIZE = 10`). */
export async function publicIsrFetchAll<T>(
  path: string,
  revalidateSeconds = 60,
): Promise<T[]> {
  const sep = path.includes('?') ? '&' : '?';
  const first = await publicIsrFetch<PagedResponse<T>>(`${path}${sep}page=1`, revalidateSeconds);
  if (!first) return [];

  const totalPages = Math.min(Math.max(first.meta?.totalPages ?? 1, 1), 25);
  if (totalPages === 1) return first.data ?? [];

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      publicIsrFetch<PagedResponse<T>>(`${path}${sep}page=${i + 2}`, revalidateSeconds),
    ),
  );
  return [
    ...(first.data ?? []),
    ...rest.flatMap((page) => page?.data ?? []),
  ];
}

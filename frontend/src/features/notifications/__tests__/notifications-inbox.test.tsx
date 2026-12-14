import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsInbox } from '../notifications-inbox';
import type { NotificationListResponse } from '../notification-bell';

const navMock = vi.hoisted(() => ({ replace: vi.fn(), search: '' }));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: navMock.replace }),
  useSearchParams: () => new URLSearchParams(navMock.search),
}));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: toastMock }));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeInbox(rows: unknown[] = [NOTIFICATION]): NotificationListResponse {
  return {
    data: rows,
    meta: { page: 1, limit: 10, total: rows.length, totalPages: 1, unreadCount: rows.length },
  } as NotificationListResponse;
}

const NOTIFICATION = {
  _id: 'notif-1',
  type: 'booking_confirmed',
  payload: { reference: 'BK-1', bookingType: 'flight' },
  createdAt: '2026-12-08T10:00:00.000Z',
};

function renderInbox(initialData: NotificationListResponse, initialUnread = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <NotificationsInbox
        initialData={initialData}
        initialPage={1}
        initialUnread={initialUnread}
      />
    </QueryClientProvider>,
  );
  return {
    ...view,
    rerenderWith: (nextData: NotificationListResponse, nextUnread: boolean) =>
      view.rerender(
        <QueryClientProvider client={queryClient}>
          <NotificationsInbox
            initialData={nextData}
            initialPage={1}
            initialUnread={nextUnread}
          />
        </QueryClientProvider>,
      ),
  };
}

describe('NotificationsInbox', () => {
  beforeEach(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    navMock.search = '';
    navMock.replace.mockReset();
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('marks a row read through the backend', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/read')) return jsonResponse({ updated: 1 });
      return jsonResponse(makeInbox());
    });
    vi.stubGlobal('fetch', fetchMock);

    renderInbox(makeInbox());

    expect(screen.getByText('BK-1 · flight')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mark Booking confirmed as read' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications/notif-1/read',
        expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
      ),
    );
  });

  it('refetches with the page and unread filter from the URL after navigation', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(makeInbox([])));
    vi.stubGlobal('fetch', fetchMock);

    const view = renderInbox(makeInbox([]));
    navMock.search = '?page=2&unread=true';
    view.rerenderWith(makeInbox([]), true);

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications?page=2&unread=true',
        expect.objectContaining({ credentials: 'include' }),
      ),
    );
    expect(screen.getByRole('button', { name: 'Unread' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('offers a recovery action for an empty unread inbox', () => {
    navMock.search = '?unread=true';
    renderInbox(makeInbox([]), true);

    fireEvent.click(screen.getByRole('button', { name: 'Show all notifications' }));
    expect(navMock.replace).toHaveBeenCalledWith('/notifications');
  });

  it('keeps the previous rows visible while the next page/filter is loading', async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    }));
    vi.stubGlobal('fetch', fetchMock);

    const view = renderInbox(makeInbox([NOTIFICATION]));
    expect(screen.getByText('BK-1 · flight')).toBeInTheDocument();

    navMock.search = '?page=2&unread=true';
    view.rerenderWith(makeInbox([]), true);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications?page=2&unread=true',
        expect.objectContaining({ credentials: 'include' }),
      ),
    );

    expect(screen.getByText('BK-1 · flight')).toBeInTheDocument();
    expect(screen.queryByText('No unread notifications')).toBeNull();
    expect(screen.getByText('Loading…')).toBeInTheDocument();

    resolveFetch(jsonResponse(makeInbox([])));
    await waitFor(() => expect(screen.queryByText('BK-1 · flight')).toBeNull());
    expect(screen.getByText('No unread notifications')).toBeInTheDocument();
  });
});

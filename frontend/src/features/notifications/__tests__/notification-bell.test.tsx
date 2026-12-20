import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMoney } from '@/lib/format/money';
import { NotificationBell } from '../notification-bell';

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

const authMock = vi.hoisted(() => ({
  user: {
    id: 'user-1',
    preferredCurrency: 'USD',
  } as { id: string; preferredCurrency: string } | null,
}));

vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderBell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationBell />
    </QueryClientProvider>,
  );
}

describe('NotificationBell', () => {
  beforeEach(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    authMock.user = { id: 'user-1', preferredCurrency: 'USD' };
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows the unread count from meta and marks one row as read', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/read')) return jsonResponse({ updated: 1, readAt: new Date().toISOString() });
      return jsonResponse({
        data: [
          {
            _id: 'notif-1',
            type: 'booking_confirmed',
            payload: { reference: 'TB7QK2', bookingType: 'flight', status: 'confirmed' },
            createdAt: '2026-12-08T10:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 2, totalPages: 1, unreadCount: 2 },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderBell();
    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/notifications?page=1&unread=true',
      expect.objectContaining({ credentials: 'include' }),
    );

    fireEvent.click(bell);
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByText('TB7QK2 · flight · confirmed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mark Booking confirmed as read' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/notifications/notif-1/read',
        expect.objectContaining({ method: 'PATCH' }),
      ),
    );
  });

  it('formats payload amounts in the platform currency regardless of the preferred currency', async () => {
    authMock.user = { id: 'user-1', preferredCurrency: 'JPY' };
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            _id: 'notif-amount',
            type: 'refund_issued',
            payload: { reference: 'RF-9', amountMinor: 123456 },
            createdAt: '2026-12-08T09:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));

    expect(
      await screen.findByText(`RF-9 · ${formatMoney(123456).replace(/\u00a0/g, ' ')}`),
    ).toBeInTheDocument();
    expect(screen.queryByText(/¥/)).not.toBeInTheDocument();
  });

  it('shows unread rows with relative time and the absolute timestamp in the title', async () => {
    const createdAt = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    const absolute = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(createdAt));
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            _id: 'notif-time',
            type: 'booking_confirmed',
            payload: { reference: 'TB-TIME', bookingType: 'hotel', status: 'confirmed' },
            createdAt,
          },
        ],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1, unreadCount: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    const relative = await screen.findByText('3 hours ago', { selector: 'time' });

    expect(relative).toHaveAttribute('datetime', createdAt);
    expect(relative).toHaveAttribute('title', absolute);
  });

  it('does not claim the user is caught up while the unread counter is positive', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [],
        meta: { page: 1, limit: 10, total: 5, totalPages: 1, unreadCount: 3 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 3 unread' }));

    expect(await screen.findByRole('status')).toHaveTextContent('You have 3 unread notifications');
    expect(screen.queryByText('You are all caught up')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all notifications/i })).toHaveAttribute(
      'href',
      '/notifications',
    );
  });

  it('shows a friendly empty state when nothing is unread', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 1, unreadCount: 0 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderBell();
    const bell = await screen.findByRole('button', { name: 'Notifications, no unread items' });
    fireEvent.click(bell);

    expect(await screen.findByText('You are all caught up')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view all notifications/i })).toHaveAttribute(
      'href',
      '/notifications',
    );
  });
});

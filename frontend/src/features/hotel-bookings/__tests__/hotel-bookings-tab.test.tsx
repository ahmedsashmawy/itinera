import * as React from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatMoney } from '@/lib/format/money';
import { HotelBookingsTab } from '../hotel-bookings-tab';
import { bookingFixture, json, renderWithQuery } from './test-utils';

const redirectToLogin = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: null, isLoading: false, redirectToLogin }),
}));

function page(rows: unknown[]) {
  return { data: rows, meta: { page: 1, limit: 10, total: rows.length, totalPages: 1 } };
}

describe('HotelBookingsTab (HTL-20)', () => {
  beforeEach(() => redirectToLogin.mockReset());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('loads each group with only page and group, and links rows by id', async () => {
    const upcoming = { ...bookingFixture(), group: 'upcoming' };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('group=upcoming')) return json(page([upcoming]));
      return json(page([]));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithQuery(<HotelBookingsTab />);

    const link = await screen.findByRole('link', { name: /Nile View Hotel/ });
    expect(link).toHaveAttribute('href', '/bookings/hotels/bk1');
    expect(link).toHaveTextContent('HTL-7Q2K9M');
    expect(link).toHaveTextContent('Rooms 101, 204');
    expect(link).toHaveTextContent(formatMoney(54_000).replace(/\u00a0/g, ' '));

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Cancelled' }), { button: 0 });
    expect(await screen.findByText('No cancelled stays')).toBeInTheDocument();

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls).toContain('/api/hotel-bookings?group=upcoming&page=1');
    expect(urls).toContain('/api/hotel-bookings?group=cancelled&page=1');
    expect(urls.some((url) => url.includes('status='))).toBe(false);
  });

  it('sends a signed-out visitor to login (ACC-10)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ statusCode: 401, error: 'AUTH_REQUIRED', message: 'Sign in', details: [] }, 401)),
    );

    renderWithQuery(<HotelBookingsTab />);

    await waitFor(() => expect(redirectToLogin).toHaveBeenCalled());
  });
});

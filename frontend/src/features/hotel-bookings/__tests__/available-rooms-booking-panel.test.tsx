import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '@/lib/api/types';
import { AvailableRoomsBookingPanel } from '../available-rooms-booking-panel';

const routerPush = vi.hoisted(() => vi.fn());
const redirectToLogin = vi.hoisted(() => vi.fn());
const authState = vi.hoisted(() => ({ user: null as UserProfile | null }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush, replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: authState.user, isLoading: false, redirectToLogin }),
}));

vi.mock('@number-flow/react', () => ({
  default: ({ value }: { value: number }) => <span>{value}</span>,
  NumberFlowGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const TRAVELER: UserProfile = {
  id: 'u1',
  name: 'Nour Hassan',
  email: 'nour@example.com',
  role: 'user',
  providerType: null,
  providerId: null,
  status: 'active',
  phone: null,
  preferredCurrency: 'USD',
  mustChangePassword: false,
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const ROOMS = {
  data: [
    {
      id: 'room-a',
      roomNumber: '101',
      type: 'double',
      beds: 1,
      maxOccupancy: 2,
      pricePerNightMinor: 10000,
      totalStayPriceMinor: 30000,
    },
  ],
  meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AvailableRoomsBookingPanel
        hotelId="hotel-1"
        hotelName="Nile View Hotel"
        isActive
        initialCheckIn="2099-01-10"
        initialCheckOut="2099-01-13"
        initialGuests={2}
        initialRooms={1}
      />
    </QueryClientProvider>,
  );
}

describe('AvailableRoomsBookingPanel', () => {
  beforeEach(() => {
    routerPush.mockReset();
    redirectToLogin.mockReset();
    authState.user = TRAVELER;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    // DateRangePicker chooses popover vs Vaul sheet with matchMedia.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        media: '',
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('holds the selected room with childAges [] and opens checkout by booking id', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/hotels/hotel-1/rooms/available')) return json(ROOMS);
      if (url === '/api/hotel-bookings' && init?.method === 'POST') return json({ id: 'booking-9' }, 201);
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Room 101/ }));
    fireEvent.click(screen.getByRole('button', { name: /Hold room & pay/ }));

    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/checkout/hotel/booking-9'));
    const post = fetchMock.mock.calls.find(([url]) => String(url) === '/api/hotel-bookings');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      hotelId: 'hotel-1',
      checkIn: '2099-01-10',
      checkOut: '2099-01-13',
      rooms: [{ roomId: 'room-a', adults: 2, childAges: [] }],
    });
  });

  it('sends a guest to login with the stay preserved instead of holding (ACC-10)', async () => {
    authState.user = null;
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () =>
      json(ROOMS),
    );
    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState(null, '', '/hotels/hotel-1');

    renderPanel();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Room 101/ }));
    fireEvent.click(screen.getByRole('button', { name: /Sign in to book/ }));

    expect(redirectToLogin).toHaveBeenCalledWith(
      '/hotels/hotel-1?checkIn=2099-01-10&checkOut=2099-01-13&guests=2&rooms=1',
    );
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'POST')).toBe(false);
  });

  it('maps 400 VALIDATION_FAILED details onto the dates, the room and a FormErrorSummary (GEN-02)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/hotels/hotel-1/rooms/available')) return json(ROOMS);
      if (init?.method === 'POST') {
        return json(
          {
            statusCode: 400,
            error: 'VALIDATION_FAILED',
            message: 'The request is invalid.',
            details: [
              { field: 'checkIn', issue: 'cannot be in the past' },
              { field: 'rooms[0]', issue: "exceeds the room's maximum occupancy of 2" },
            ],
          },
          400,
        );
      }
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Room 101/ }));
    fireEvent.click(screen.getByRole('button', { name: /Hold room & pay/ }));

    expect(await screen.findByText('Please fix the following fields')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review stay dates' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review room 101' })).toBeInTheDocument();
    expect(screen.getByText('Check-in cannot be in the past')).toBeInTheDocument();
    expect(screen.getByText("Room 101: exceeds the room's maximum occupancy of 2")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stay dates|Jan/ })).toHaveAttribute('aria-invalid', 'true');
    expect(routerPush).not.toHaveBeenCalled();

    // Editing the selection makes the server's answer stale.
    fireEvent.click(screen.getByRole('checkbox', { name: /Room 101/ }));
    await waitFor(() => expect(screen.queryByText('Please fix the following fields')).not.toBeInTheDocument());
  });

  it('does not list rooms for a stay over 92 nights', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(async () =>
      json(ROOMS),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AvailableRoomsBookingPanel
          hotelId="hotel-1"
          hotelName="Nile View Hotel"
          isActive
          initialCheckIn="2099-01-10"
          initialCheckOut="2099-04-13"
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Stays are limited to 92 nights')).toBeInTheDocument();
    expect(screen.getByText(/A stay can be at most 92 nights/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes availability and clears the selection on 409 ROOM_UNAVAILABLE (HTL-18)', async () => {
    let roomFetches = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('/api/hotels/hotel-1/rooms/available')) {
        roomFetches += 1;
        return json(ROOMS);
      }
      if (init?.method === 'POST') {
        return json({ statusCode: 409, error: 'ROOM_UNAVAILABLE', message: 'Room taken', details: [] }, 409);
      }
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPanel();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Room 101/ }));
    fireEvent.click(screen.getByRole('button', { name: /Hold room & pay/ }));

    expect(await screen.findByText('Those rooms are no longer free')).toBeInTheDocument();
    await waitFor(() => expect(roomFetches).toBe(2));
    expect(screen.getByRole('checkbox', { name: /Room 101/ })).not.toBeChecked();
    expect(routerPush).not.toHaveBeenCalled();
  });
});

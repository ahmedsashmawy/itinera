import * as React from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SeatMapPicker, type SeatMapPickerProps } from '../seat-map-picker';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const redirectToLogin = vi.hoisted(() => vi.fn());

vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ redirectToLogin }),
}));

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

type Seat = { seatNo: string; assigned: boolean };
type Segment = SeatMapPickerProps['segments'][number];
type Passenger = SeatMapPickerProps['passengers'][number];

function cabinMap(flightId: string, seats: Seat[]) {
  return {
    cabins: [
      {
        cabinId: flightId === 'flight-out' ? 'cabin-out' : 'cabin-return',
        cabinClass: 'economy',
        capacity: seats.length,
        seats,
      },
    ],
  };
}

const OUTBOUND: Segment = {
  flightId: 'flight-out',
  cabinId: 'cabin-out',
  cabinClass: 'economy',
  departureAirportId: 'CAI',
  arrivalAirportId: 'JFK',
};
const RETURN: Segment = {
  flightId: 'flight-return',
  cabinId: 'cabin-return',
  cabinClass: 'economy',
  departureAirportId: 'JFK',
  arrivalAirportId: 'CAI',
};
const ADULT: Passenger = { name: 'Nour', passengerType: 'adult', seatNo: '1A' };
const INFANT: Passenger = { name: 'Baby', passengerType: 'infant' };

function renderPicker(
  props: Partial<SeatMapPickerProps> = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SeatMapPicker
        bookingId="bk1"
        segments={[OUTBOUND]}
        passengers={[ADULT]}
        {...props}
      />
    </QueryClientProvider>,
  );
}

// Imported after the mocks so the hoisted mocks apply to the component module.
import { render } from '@testing-library/react';

function mapFetch(seats: Seat[], assignments = 0) {
  const patchCalls: Array<{ url: string; body: unknown }> = [];
  let mapCalls = 0;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.startsWith('/api/flights/') && url.endsWith('/seats')) {
      mapCalls += 1;
      const flightId = url.split('/')[3];
      return json(cabinMap(decodeURIComponent(flightId), seats));
    }
    if (url === '/api/flight-bookings/bk1/seat') {
      const body = JSON.parse(String(init?.body)) as unknown;
      patchCalls.push({ url, body });
      if (assignments > 0) {
        assignments -= 1;
        return json(
          {
            statusCode: 409,
            error: 'DUPLICATE',
            message: 'That seat is already taken.',
            details: [{ field: 'seatNo', issue: 'already assigned' }],
          },
          409,
        );
      }
      return json({ id: 'bk1', status: 'confirmed', passengers: [] });
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  return { fetchMock, patchCalls, getMapCalls: () => mapCalls };
}

describe('SeatMapPicker (FLT-28)', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    redirectToLogin.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('excludes infants from the passenger list and explains why', async () => {
    const { fetchMock } = mapFetch([
      { seatNo: '1A', assigned: false },
      { seatNo: '1B', assigned: false },
    ]);
    vi.stubGlobal('fetch', fetchMock);

    renderPicker({ passengers: [ADULT, INFANT] });

    const options = await screen.findByRole('combobox', { name: 'Assign seat for' });
    await waitFor(() => expect(screen.getByRole('button', { name: /Seat 1A/ })).toBeInTheDocument());
    expect(screen.queryByRole('option', { name: /Baby/ })).not.toBeInTheDocument();
    expect(options).toHaveTextContent('Nour');
    expect(
      screen.getByText(/infants do not occupy a seat and cannot be assigned one/i),
    ).toBeInTheDocument();
  });

  it('sends the active segment cabin id for a round-trip return seat', async () => {
    const { fetchMock, patchCalls } = mapFetch([
      { seatNo: '1A', assigned: false },
      { seatNo: '2B', assigned: false },
      { seatNo: '3C', assigned: false },
    ]);
    vi.stubGlobal('fetch', fetchMock);
    const onAssigned = vi.fn();
    const roundTripPassenger: Passenger = {
      name: 'Nour',
      passengerType: 'adult',
      seatNo: '1A',
      seatAssignments: { 'cabin-out': '1A', 'cabin-return': '2B' },
    };

    renderPicker({
      segments: [OUTBOUND, RETURN],
      passengers: [roundTripPassenger],
      onAssigned,
    });

    fireEvent.click(await screen.findByRole('tab', { name: 'JFK → CAI · economy' }));
    const seat = await screen.findByRole('button', { name: 'Seat 3C, available' });
    fireEvent.click(seat);

    await waitFor(() => expect(patchCalls).toHaveLength(1));
    expect(patchCalls[0].body).toEqual({
      passengerIndex: 0,
      cabinId: 'cabin-return',
      seatNo: '3C',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/flights/flight-return/seats',
      expect.any(Object),
    );
    await waitFor(() => expect(onAssigned).toHaveBeenCalledTimes(1));
    expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('Seat 3C'));
  });

  it('disables occupied seats and never patches them', async () => {
    const { fetchMock, patchCalls } = mapFetch([
      { seatNo: '1A', assigned: false },
      { seatNo: '1B', assigned: true },
    ]);
    vi.stubGlobal('fetch', fetchMock);

    renderPicker();

    const occupied = await screen.findByRole('button', { name: 'Seat 1B, occupied' });
    expect(occupied).toBeDisabled();
    fireEvent.click(occupied);
    expect(patchCalls).toHaveLength(0);
  });

  it('shows the current passenger seat as your seat even when the map marks it assigned', async () => {
    const { fetchMock, patchCalls } = mapFetch([
      { seatNo: '1A', assigned: true },
      { seatNo: '1B', assigned: false },
    ]);
    vi.stubGlobal('fetch', fetchMock);

    renderPicker();

    const ownSeat = await screen.findByRole('button', { name: 'Seat 1A, your seat' });
    expect(ownSeat).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Seat 1A, occupied' })).not.toBeInTheDocument();
    fireEvent.click(ownSeat);
    expect(patchCalls).toHaveLength(0);
  });

  it('explains a duplicate-seat conflict and refetches the seat map', async () => {
    const { fetchMock, patchCalls, getMapCalls } = mapFetch(
      [
        { seatNo: '1A', assigned: false },
        { seatNo: '1B', assigned: false },
      ],
      1,
    );
    vi.stubGlobal('fetch', fetchMock);

    renderPicker();

    fireEvent.click(await screen.findByRole('button', { name: 'Seat 1B, available' }));

    expect(await screen.findByText(/seat was just taken/i)).toBeInTheDocument();
    expect(toastMock.error).toHaveBeenCalledWith('That seat is already taken.');
    expect(patchCalls).toHaveLength(1);
    await waitFor(() => expect(getMapCalls()).toBeGreaterThanOrEqual(2));
  });
});

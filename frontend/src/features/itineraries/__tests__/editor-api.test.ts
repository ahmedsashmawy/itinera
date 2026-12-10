import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetchMock = vi.hoisted(() =>
  vi.fn<(path: string, init?: RequestInit) => Promise<never>>(
    async () => ({}) as never,
  ),
);

vi.mock('@/lib/api/client', () => ({ apiFetch: apiFetchMock }));

import { getItineraryFlights, getItineraryHotels } from '../api';

function lastPath(): string {
  const call = apiFetchMock.mock.calls.at(-1);
  return String(call?.[0] ?? '');
}

function lastParams(): URLSearchParams {
  return new URL(lastPath(), 'https://meridian.local').searchParams;
}

describe('itinerary finder API', () => {
  beforeEach(() => {
    apiFetchMock.mockClear();
  });

  it('derives passengers from adults + children and omits unset params', async () => {
    await getItineraryFlights('68f000000000000000000001', {
      originAirportId: 'CAI',
      adults: 2,
      children: 1,
    });

    const params = lastParams();
    expect(params.get('passengers')).toBe('3');
    expect(params.get('adults')).toBe('2');
    expect(params.get('children')).toBe('1');
    expect(params.has('infants')).toBe(false);
    expect(params.has('returnDate')).toBe(false);
    expect(params.has('cabinClass')).toBe(false);
  });

  it('drops returnDate and returnPage for a one-way search', async () => {
    await getItineraryFlights('68f000000000000000000001', {
      originAirportId: 'CAI',
      direction: 'one_way',
      returnDate: '2026-12-20',
      returnPage: 2,
      adults: 1,
    });

    const params = lastParams();
    expect(params.get('direction')).toBe('one_way');
    expect(params.has('returnDate')).toBe(false);
    expect(params.has('returnPage')).toBe(false);
    expect(params.get('passengers')).toBe('1');
  });

  it('keeps the return leg for a round trip', async () => {
    await getItineraryFlights('68f000000000000000000001', {
      originAirportId: 'CAI',
      direction: 'round_trip',
      returnDate: '2026-12-20',
      returnPage: 2,
      adults: 1,
      children: 0,
    });

    const params = lastParams();
    expect(params.get('returnDate')).toBe('2026-12-20');
    expect(params.get('returnPage')).toBe('2');
    expect(params.get('passengers')).toBe('1');
  });

  it('asks the hotel finder with the group, guests and rooms', async () => {
    await getItineraryHotels('68f000000000000000000001', {
      groupIndex: 1,
      guests: 3,
      rooms: 2,
    });

    const params = lastParams();
    expect(params.get('groupIndex')).toBe('1');
    expect(params.get('guests')).toBe('3');
    expect(params.get('rooms')).toBe('2');
    expect(params.has('page')).toBe(false);
  });
});

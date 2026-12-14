import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlightResults } from '../flight-results';
import type { FlightSearchInput } from '../types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

const INPUT: FlightSearchInput = {
  departureAirportId: 'CAI',
  arrivalAirportId: 'JFK',
  departureDate: '2026-12-20',
  returnDate: '2026-12-27',
  adults: 2,
  children: 1,
  infants: 0,
  cabinClass: 'economy',
  minPriceMinor: 10000,
  maxPriceMinor: 90000,
  sort: 'duration',
  page: 1,
  returnPage: 1,
};

const EMPTY_META = { page: 1, limit: 10, total: 0, totalPages: 1 };

afterEach(cleanup);

function renderResults(roundTrip: boolean) {
  return render(
    <FlightResults
      input={roundTrip ? INPUT : { ...INPUT, returnDate: '' }}
      outbound={[]}
      outboundMeta={EMPTY_META}
      returnFlights={[]}
      returnMeta={roundTrip ? EMPTY_META : undefined}
      airports={{}}
    />,
  );
}

function expectCriteriaPreserved(href: string | null) {
  expect(href?.startsWith('/flights?')).toBe(true);
  const query = new URLSearchParams(href?.split('?')[1] ?? '');
  expect(query.get('departureAirportId')).toBe('CAI');
  expect(query.get('arrivalAirportId')).toBe('JFK');
  expect(query.get('departureDate')).toBe('2026-12-20');
  expect(query.get('adults')).toBe('2');
  expect(query.get('children')).toBe('1');
  expect(query.get('cabinClass')).toBe('economy');
  expect(query.get('minPriceMinor')).toBe('10000');
  expect(query.get('maxPriceMinor')).toBe('90000');
  expect(query.get('sort')).toBe('duration');
}

describe('FlightResults empty-state recovery', () => {
  it('keeps the current criteria on the one-way Edit search link', () => {
    renderResults(false);

    const link = screen.getByRole('link', { name: 'Edit search' });
    expectCriteriaPreserved(link.getAttribute('href'));
    expect(new URLSearchParams(link.getAttribute('href')?.split('?')[1] ?? '').has('returnDate')).toBe(
      false,
    );
  });

  it('keeps the current criteria on both round-trip Edit search links', () => {
    renderResults(true);

    const links = screen.getAllByRole('link', { name: 'Edit search' });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expectCriteriaPreserved(link.getAttribute('href'));
      expect(new URLSearchParams(link.getAttribute('href')?.split('?')[1] ?? '').get('returnDate')).toBe(
        '2026-12-27',
      );
    }
  });
});

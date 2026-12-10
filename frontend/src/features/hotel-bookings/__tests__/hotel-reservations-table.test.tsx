import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelReservationRow } from '../hotel-booking-model';
import { HotelReservationsTable, rangeLabel } from '../hotel-reservations-table';
import { isCalendarDate, normalizeReservationFilters } from '../reservation-search-params';
import { NoopResizeObserver } from './test-utils';

const setParams = vi.hoisted(() => vi.fn());
vi.mock('nuqs', () => ({ useQueryStates: () => [{}, setParams] }));

const ROWS: HotelReservationRow[] = [
  {
    id: 'res-1',
    reference: 'HTL-7Q2K9M',
    status: 'confirmed',
    guest: { userId: 'g1', name: 'Nour Hassan', email: 'nour@example.com' },
    checkIn: '2027-03-10',
    checkOut: '2027-03-13',
    rooms: [{ roomId: 'r1', roomNumber: '101', guests: { adults: 2, children: 1 } }],
    totalMinor: 36000,
  },
];
const PAGE = { data: ROWS, meta: { page: 1, limit: 10, total: 1, totalPages: 1 } };
const NO_FILTERS = { status: null, from: null, to: null, page: 1 };

describe('HotelReservationsTable (HTL-22)', () => {
  beforeEach(() => {
    setParams.mockReset();
    vi.stubGlobal('ResizeObserver', NoopResizeObserver);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('keeps the first click of a range and writes from/to to the URL after the second', () => {
    render(<HotelReservationsTable filters={NO_FILTERS} page={PAGE} />);

    const dates = screen.getByRole('button', { name: 'Stays overlapping' });
    expect(dates).toHaveTextContent('Any dates');
    fireEvent.click(dates);
    fireEvent.click(screen.getByRole('button', { name: /\b10th\b/ }));

    // Half a range is kept locally: nothing is written yet and the picker stays open.
    expect(setParams).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /\b14th\b/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\b14th\b/ }));

    expect(setParams).toHaveBeenCalledTimes(1);
    expect(setParams).toHaveBeenCalledWith({
      from: expect.stringMatching(/^\d{4}-\d{2}-10$/),
      to: expect.stringMatching(/^\d{4}-\d{2}-14$/),
      page: null,
    });
    expect(screen.queryByRole('button', { name: /\b14th\b/ })).not.toBeInTheDocument();
  });

  it('labels a one-sided date filter instead of "Any dates"', () => {
    render(<HotelReservationsTable filters={{ ...NO_FILTERS, from: '2027-03-01' }} page={PAGE} />);
    expect(screen.getByRole('button', { name: 'Stays overlapping' })).toHaveTextContent('From Mar 1, 2027');

    expect(rangeLabel(null, '2027-03-31')).toBe('Until Mar 31, 2027');
    expect(rangeLabel('2027-03-01', '2027-03-31')).toBe('Mar 1, 2027 – Mar 31, 2027');
    expect(rangeLabel(null, null)).toBe('Any dates');
  });
});

describe('reservation URL dates', () => {
  it('accepts only real calendar days', () => {
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(isCalendarDate('2027-02-29')).toBe(false);
    expect(isCalendarDate('2027-02-30')).toBe(false);
    expect(isCalendarDate('2027-13-01')).toBe(false);
    expect(isCalendarDate('2027-3-1')).toBe(false);
    expect(isCalendarDate(null)).toBe(false);
  });

  it('drops an impossible date before it reaches the backend', () => {
    expect(normalizeReservationFilters({ status: null, from: '2027-02-30', to: '2027-03-31', page: 1 })).toEqual({
      status: null,
      from: null,
      to: '2027-03-31',
      page: 1,
    });
  });
});

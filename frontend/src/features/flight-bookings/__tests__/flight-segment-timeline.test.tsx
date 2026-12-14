import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import type { BookingSegment } from '../my-bookings-types';
import { FlightSegmentTimeline } from '../flight-segment-timeline';

const SEGMENT: BookingSegment = {
  flightId: '6708f1a1c2b3d4e5f6071829',
  flightNumber: 'MS986',
  airlineName: 'EgyptAir',
  departureAirportId: 'CAI',
  arrivalAirportId: 'JFK',
  durationMin: 690,
  cabinId: '6708f1a1c2b3d4e5f607182a',
  cabinClass: 'economy',
  departureUtc: '2026-12-20T06:00:00.000Z',
  arrivalUtc: '2026-12-20T17:30:00.000Z',
  departureTimeZone: 'Africa/Cairo',
  arrivalTimeZone: 'America/New_York',
  priceMinor: 50000,
  baggage: { freeBags: 1, maxBagKg: 23, extraBagPriceMinor: 5000, maxExtraBags: 2 },
};

afterEach(cleanup);

describe('FlightSegmentTimeline', () => {
  it('renders local clocks through the shared timeline and keeps booking details', () => {
    render(<FlightSegmentTimeline segments={[SEGMENT]} />);

    expect(screen.getByText('CAI')).toBeInTheDocument();
    expect(screen.getByText('JFK')).toBeInTheDocument();
    // 06:00Z is 08:00 in Cairo and 17:30Z is 12:30 in New York in December.
    expect(screen.getByText('08:00')).toBeInTheDocument();
    expect(screen.getByText('12:30')).toBeInTheDocument();
    expect(screen.getByText('11h 30m')).toBeInTheDocument();
    expect(screen.getByText('EgyptAir')).toBeInTheDocument();
    expect(screen.getByText('MS986')).toBeInTheDocument();
    expect(screen.getByText('Economy')).toBeInTheDocument();
    expect(screen.getByText(/1 free bag up to 23 kg/)).toBeInTheDocument();
  });
});

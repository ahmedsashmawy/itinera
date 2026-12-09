import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { FlightTimelineMeta } from '../flight-timeline-meta';

afterEach(cleanup);

function renderTimeline() {
  return render(
    <FlightTimelineMeta
      departureAirportId="CAI"
      arrivalAirportId="JFK"
      departureUtc="2026-12-20T06:00:00.000Z"
      arrivalUtc="2026-12-20T17:30:00.000Z"
      departureTimeZone="Africa/Cairo"
      arrivalTimeZone="America/New_York"
      durationMin={690}
    />,
  );
}

describe('FlightTimelineMeta', () => {
  it('shows each airport wall clock in its own IANA zone', () => {
    renderTimeline();

    expect(screen.getByText('CAI')).toBeInTheDocument();
    expect(screen.getByText('JFK')).toBeInTheDocument();
    // 06:00Z is 08:00 in Cairo (EET, UTC+2) in December.
    expect(screen.getByText('08:00')).toBeInTheDocument();
    // 17:30Z is 12:30 in New York (EST, UTC-5) in December.
    expect(screen.getByText('12:30')).toBeInTheDocument();
    expect(screen.getByText('11h 30m')).toBeInTheDocument();
  });

  it('never prints the raw UTC clocks', () => {
    renderTimeline();

    expect(screen.queryByText('06:00')).not.toBeInTheDocument();
    expect(screen.queryByText('17:30')).not.toBeInTheDocument();
    expect(screen.queryByText(/2026-12-20T/)).not.toBeInTheDocument();
  });
});

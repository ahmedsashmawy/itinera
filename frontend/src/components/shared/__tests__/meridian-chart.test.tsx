import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatMoney } from '@/lib/format/money';
import {
  MERIDIAN_CHART_PALETTE,
  MeridianBarChart,
  MeridianChartTooltip,
} from '../meridian-chart';

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

afterEach(() => {
  cleanup();
});

describe('MeridianChart primitives (BON-01)', () => {
  it('uses CSS-variable semantic tokens without hardcoded hex colors', () => {
    for (const token of MERIDIAN_CHART_PALETTE) {
      expect(token).toMatch(/^var\(--[a-z0-9-]+\)$/);
    }
  });

  it('MeridianChartTooltip formats USD and zero-decimal JPY amounts accurately', () => {
    const { rerender } = render(
      <MeridianChartTooltip
        active
        label="Atlas Airways"
        payload={[
          { name: 'Revenue', value: 125000, color: 'var(--primary)', dataKey: 'revenueMinor' },
          { name: 'Bookings', value: 14, color: 'var(--accent)', dataKey: 'bookings' },
        ]}
        formatValue={(val, name) => (name === 'Revenue' ? formatMoney(val, 'USD') : `${val}`)}
      />,
    );

    expect(screen.getByText('Atlas Airways')).toBeInTheDocument();
    expect(screen.getByText('$1,250.00')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();

    rerender(
      <MeridianChartTooltip
        active
        label="Kyoto Inn"
        payload={[{ name: 'Revenue', value: 12500, color: 'var(--primary)', dataKey: 'revenueMinor' }]}
        formatValue={(val) => formatMoney(val, 'JPY')}
      />,
    );

    expect(screen.getByText('¥12,500')).toBeInTheDocument();
  });

  it('MeridianBarChart renders accessible figure summary and empty fallback', () => {
    const { rerender } = render(
      <MeridianBarChart
        title="Revenue by provider"
        description="Confirmed bookings across airlines and hotels"
        summary="Atlas Air led with $1,250.00 across 14 bookings."
        data={[{ providerName: 'Atlas Air', revenueMinor: 125000 }]}
        categoryKey="providerName"
        series={[{ dataKey: 'revenueMinor', label: 'Revenue' }]}
      />,
    );

    const figure = screen.getByRole('figure', { name: 'Revenue by provider' });
    expect(figure).toBeInTheDocument();
    expect(screen.getByText('Confirmed bookings across airlines and hotels')).toBeInTheDocument();
    expect(screen.getByText('Atlas Air led with $1,250.00 across 14 bookings.')).toBeInTheDocument();

    rerender(
      <MeridianBarChart
        title="Revenue by provider"
        data={[]}
        categoryKey="providerName"
        series={[{ dataKey: 'revenueMinor', label: 'Revenue' }]}
        emptyLabel="No bookings recorded in this period."
      />,
    );

    expect(screen.getByText('No bookings recorded in this period.')).toBeInTheDocument();
  });

  it('MeridianBarChart renders multi-series legend, respects headingAs, and auto-generates summary', () => {
    render(
      <MeridianBarChart
        title="Monthly bookings"
        headingAs="h2"
        data={[
          { month: 'Jan', flights: 12, hotels: 8 },
          { month: 'Feb', flights: 15, hotels: 11 },
        ]}
        categoryKey="month"
        series={[
          { dataKey: 'flights', label: 'Flights' },
          { dataKey: 'hotels', label: 'Hotels' },
        ]}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Monthly bookings' })).toBeInTheDocument();
    const legend = screen.getByRole('list', { name: 'Chart legend' });
    expect(legend).toHaveTextContent('Flights');
    expect(legend).toHaveTextContent('Hotels');
    expect(screen.getByText(/2 items: Jan \(Flights: 12, Hotels: 8\)/)).toBeInTheDocument();
  });
});

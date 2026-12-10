import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminAnalytics, type AnalyticsView } from '../admin-analytics';

const routerMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/components/shared/meridian-chart', () => ({
  MERIDIAN_CHART_PALETTE: ['#000000', '#111111'],
  MeridianBarChart: ({ title }: { title: string }) => <div>{title}</div>,
}));
vi.mock('@/components/shared/motion-primitives', () => ({
  AnimatedMoney: ({ amountMinor, currency }: { amountMinor: number; currency: string }) => (
    <span>{`${amountMinor} ${currency}`}</span>
  ),
}));

const ANALYTICS: AnalyticsView = {
  from: null,
  to: null,
  currency: 'USD',
  totals: { bookings: 5, revenueMinor: 100000, flightBookings: 3, hotelBookings: 2 },
  providers: [
    {
      providerType: 'airline',
      providerId: 'provider-1',
      providerName: 'Sky Air',
      bookings: 5,
      revenueMinor: 100000,
    },
  ],
};

type Props = React.ComponentProps<typeof AdminAnalytics>;

function renderAnalytics(overrides: Partial<Props> = {}) {
  return render(<AdminAnalytics analytics={ANALYTICS} from="" to="" {...overrides} />);
}

describe('AdminAnalytics', () => {
  beforeEach(() => routerMock.push.mockReset());
  afterEach(() => cleanup());

  it('shows the inverted-range error without navigating', () => {
    renderAnalytics({
      from: '2026-12-10',
      to: '2026-12-01',
      rangeError: 'The start date must be on or before the end date.',
    });

    expect(screen.getByRole('alert')).toHaveTextContent('start date must be on or before');
    fireEvent.click(screen.getByRole('button', { name: /apply period/i }));
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it('blocks an inverted period typed into the form', () => {
    renderAnalytics();

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: /apply period/i }));

    expect(routerMock.push).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('start date must be on or before');
  });

  it('pushes a valid period URL and clears the previous error', () => {
    renderAnalytics({ from: '2026-12-10', to: '2026-12-01' });

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-10' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /apply period/i }));
    expect(routerMock.push).toHaveBeenCalledWith('/admin?from=2026-12-01&to=2026-12-10');
  });

  it('keeps the period controls mounted when analytics fails', () => {
    renderAnalytics({ analytics: null, errorMessage: 'Backend offline' });

    expect(screen.getByLabelText('From')).toBeInTheDocument();
    expect(screen.getByLabelText('To')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Backend offline');
  });

  it('labels a partially specified period as a custom period', () => {
    renderAnalytics({ analytics: { ...ANALYTICS, from: '2026-12-01', to: null } });

    expect(screen.getByText('Custom period')).toBeInTheDocument();
  });

  it('syncs the inputs when the URL-provided period changes', () => {
    const view = renderAnalytics({ from: '2026-12-01', to: '2026-12-10' });

    view.rerender(
      <AdminAnalytics
        key="2026-12-02:2026-12-09"
        analytics={ANALYTICS}
        from="2026-12-02"
        to="2026-12-09"
      />,
    );

    expect(screen.getByLabelText('From')).toHaveValue('2026-12-02');
    expect(screen.getByLabelText('To')).toHaveValue('2026-12-09');
  });
});

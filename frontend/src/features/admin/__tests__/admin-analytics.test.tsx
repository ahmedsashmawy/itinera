import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminAnalytics, type AnalyticsView } from '../admin-analytics';

const routerMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('@/components/shared/itinera-chart', () => ({
  ITINERA_CHART_PALETTE: ['#000000', '#111111'],
  ItineraBarChart: ({ title }: { title: string }) => <div>{title}</div>,
}));
vi.mock('@/components/shared/motion-primitives', () => ({
  AnimatedMoney: ({ amountMinor, currency }: { amountMinor: number; currency: string }) => (
    <span>{`${amountMinor} ${currency}`}</span>
  ),
  AnimatedNumber: ({ value }: { value: number }) => <span>{value}</span>,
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

/** Click the day in the open calendar, navigating there from the current month. */
function pickDay(iso: string) {
  const [year, month] = iso.split('-').map(Number);
  const today = new Date();
  let delta = (year - today.getFullYear()) * 12 + (month - (today.getMonth() + 1));
  while (delta > 0) {
    fireEvent.click(screen.getByRole('button', { name: 'Go to the Next Month' }));
    delta -= 1;
  }
  while (delta < 0) {
    fireEvent.click(screen.getByRole('button', { name: 'Go to the Previous Month' }));
    delta += 1;
  }
  const cell = document.querySelector<HTMLElement>(`[data-day="${iso}"]`);
  if (!cell) throw new Error(`day ${iso} is not on the calendar`);
  const button = cell.querySelector('button');
  if (!button) throw new Error(`day ${iso} has no button`);
  fireEvent.click(button);
}

/** The single range trigger, labelled "Dates" with From/To summary boxes. */
function periodTrigger() {
  return screen.getByRole('button', { name: /dates/i });
}

/** Open the shared range picker and click days in the order given. */
function pickPeriod(...isos: string[]) {
  fireEvent.click(periodTrigger());
  for (const iso of isos) pickDay(iso);
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
}

function renderAnalytics(overrides: Partial<Props> = {}) {
  return render(<AdminAnalytics analytics={ANALYTICS} from="" to="" {...overrides} />);
}

describe('AdminAnalytics', () => {
  beforeEach(() => {
    routerMock.push.mockReset();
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

  it('orders a range selected in reverse before applying', () => {
    renderAnalytics();

    pickPeriod('2026-12-10', '2026-12-01');
    fireEvent.click(screen.getByRole('button', { name: /apply period/i }));

    expect(routerMock.push).toHaveBeenCalledWith('/admin?from=2026-12-01&to=2026-12-10');
  });

  it('pushes a valid period URL and clears the previous error', () => {
    renderAnalytics({ from: '2026-12-10', to: '2026-12-01' });

    pickPeriod('2026-12-01', '2026-12-10');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /apply period/i }));
    expect(routerMock.push).toHaveBeenCalledWith('/admin?from=2026-12-01&to=2026-12-10');
  });

  it('keeps the period controls mounted when analytics fails', () => {
    renderAnalytics({ analytics: null, errorMessage: 'Backend offline' });

    expect(periodTrigger()).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Backend offline');
  });

  it('labels a partially specified period as a custom period', () => {
    renderAnalytics({ analytics: { ...ANALYTICS, from: '2026-12-01', to: null } });

    expect(screen.getByText('Custom period')).toBeInTheDocument();
  });

  it('syncs the range trigger when the URL-provided period changes', () => {
    const view = renderAnalytics({ from: '2026-12-01', to: '2026-12-10' });

    expect(periodTrigger()).toHaveTextContent('Tue 1 Dec');
    expect(periodTrigger()).toHaveTextContent('Thu 10 Dec');

    view.rerender(
      <AdminAnalytics
        key="2026-12-02:2026-12-09"
        analytics={ANALYTICS}
        from="2026-12-02"
        to="2026-12-09"
      />,
    );

    expect(periodTrigger()).toHaveTextContent('Wed 2 Dec');
    expect(periodTrigger()).toHaveTextContent('Wed 9 Dec');
  });
});

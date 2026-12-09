import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BudgetTotals } from '../types';
import { BudgetBreakdownPanel } from '../components/budget-breakdown-panel';

vi.mock('@/components/shared/motion-primitives', async () => {
  const { formatMoney } = await import('@/lib/format/money');
  return {
    AnimatedMoney: ({
      amountMinor,
      currency,
    }: {
      amountMinor: number;
      currency?: string;
    }) => <span>{formatMoney(amountMinor, currency)}</span>,
  };
});

const totals: BudgetTotals = {
  byCategory: [
    { category: 'food', plannedMinor: 1234, actualMinor: 0 },
    { category: 'accommodation', plannedMinor: 2000, actualMinor: 500 },
    { category: 'in_city_transport', plannedMinor: 0, actualMinor: 0 },
    { category: 'activities', plannedMinor: 0, actualMinor: 0 },
  ],
  byDay: [{ dayId: 'day-1', plannedMinor: 3234, actualMinor: 500 }],
  transportMinor: 100,
  grandTotalMinor: 3834,
  displayCurrency: 'JPY',
  rateDate: '2026-12-09',
  conversionAvailable: false,
};

describe('BudgetBreakdownPanel', () => {
  afterEach(cleanup);

  it('keeps JPY at zero decimals and explains missing conversion', () => {
    render(
      <BudgetBreakdownPanel
        totals={totals}
        currencies={[{ code: 'JPY', exponent: 0 }]}
      />,
    );

    expect(screen.getByText('Conversion unavailable')).toBeInTheDocument();
    expect(screen.getByText('¥1,234')).toBeInTheDocument();
    expect(screen.getByText('¥3,834')).toBeInTheDocument();
    expect(screen.queryByText('¥1,234.00')).not.toBeInTheDocument();
    expect(screen.getByText('JPY')).toBeInTheDocument();
  });
});

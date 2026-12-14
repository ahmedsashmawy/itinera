'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { CurrencyRow } from '@/lib/api/types';
import { getPublicItinerary } from '../api';
import type { BudgetTotals } from '../types';
import { BudgetBreakdownPanel } from './budget-breakdown-panel';

/**
 * ITN-14 / ITN-18: the public page is cookie-free ISR, so switching display
 * currency re-reads `GET /api/itineraries/public/:id?display=` from the browser
 * instead of making the server component dynamic. Totals always come from the
 * backend's cached rates.
 */
export function PublicBudgetPanel({
  itineraryId,
  initialTotals,
  currencies,
}: {
  itineraryId: string;
  initialTotals: BudgetTotals;
  currencies: CurrencyRow[];
}) {
  const [totals, setTotals] = React.useState(initialTotals);
  const [isSwitching, setIsSwitching] = React.useState(false);

  const changeDisplay = async (currency: string) => {
    if (currency === totals.displayCurrency) return;
    setIsSwitching(true);
    try {
      const updated = await getPublicItinerary(itineraryId, currency);
      setTotals(updated.totals);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not switch the display currency.',
      );
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <BudgetBreakdownPanel
      totals={totals}
      currencies={currencies}
      onDisplayChange={changeDisplay}
      isSwitching={isSwitching}
    />
  );
}

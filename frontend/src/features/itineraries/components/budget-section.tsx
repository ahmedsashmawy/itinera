'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { CurrencyRow } from '@/lib/api/types';
import { ApiRequestError } from '@/lib/api/types';
import { getItinerary } from '../api';
import type { BudgetTotals } from '../types';
import { BudgetBreakdownPanel } from './budget-breakdown-panel';

/**
 * ITN-18: the display switch re-reads `GET /api/itineraries/:id?display=`, so
 * every converted amount comes from the backend's cached rates — never from a
 * client-side FX calculation.
 */
export function BudgetSection({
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
      const updated = await getItinerary(itineraryId, currency);
      setTotals(updated.totals);
    } catch (error) {
      toast.error(
        error instanceof ApiRequestError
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

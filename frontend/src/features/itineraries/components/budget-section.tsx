'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { CurrencyRow } from '@/lib/api/types';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { getItinerary } from '../api';
import type { Itinerary } from '../types';
import { BudgetBreakdownPanel } from './budget-breakdown-panel';
import { LinkedBookingsPanel } from './linked-bookings-panel';
import { useDisplayCurrency } from './display-currency';

/**
 * ITN-18 / ITN-27: the display switch re-reads `GET /api/itineraries/:id?display=`
 * so every converted amount comes from the backend's cached rates, never from a
 * client-side FX calculation. Linking or unlinking replaces the whole itinerary
 * with the server's recomputed totals, so the breakdown and the booked-actual
 * subtotal update together (PAY-04 keeps actuals in USD).
 */
export function BudgetSection({
  itineraryId,
  initialItinerary,
  currencies,
}: {
  itineraryId: string;
  initialItinerary: Itinerary;
  currencies: CurrencyRow[];
}) {
  const { redirectToLogin } = useAuth();
  const { displayCurrency, setDisplayCurrency } = useDisplayCurrency();
  const [itinerary, setItinerary] = React.useState(initialItinerary);
  const [isSwitching, setIsSwitching] = React.useState(false);

  const changeDisplay = async (currency: string) => {
    if (currency === displayCurrency) return;
    setIsSwitching(true);
    try {
      const updated = await getItinerary(itineraryId, currency);
      setItinerary(updated);
      setDisplayCurrency(currency);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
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
    <div className="flex min-w-0 flex-col gap-4">
      <BudgetBreakdownPanel
        totals={{ ...itinerary.totals, displayCurrency }}
        currencies={currencies}
        onDisplayChange={changeDisplay}
        isSwitching={isSwitching}
      />
      <LinkedBookingsPanel itinerary={itinerary} onItineraryChange={setItinerary} />
    </div>
  );
}

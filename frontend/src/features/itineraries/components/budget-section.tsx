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
 * client-side FX calculation. Linking/unlinking returns the recomputed itinerary
 * in the platform currency, so when a different display currency is active we
 * re-read it with `?display=` before showing the new totals — otherwise USD
 * minor units would be formatted as JPY/EUR. The booked-actual subtotal still
 * comes straight from the server and stays in the platform currency (PAY-04).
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

  /**
   * ITN-27: the booking endpoints answer in the platform currency regardless of the
   * active `?display=`. Keep the chosen currency truthful by asking the backend
   * to convert the freshly linked/unlinked totals; fall back to the response's
   * own currency if that read fails.
   */
  const handleItineraryChange = React.useCallback(
    async (updated: Itinerary) => {
      if (updated.totals.displayCurrency === displayCurrency) {
        setItinerary(updated);
        return;
      }
      try {
        const converted = await getItinerary(itineraryId, displayCurrency);
        setItinerary(converted);
        if (converted.totals.displayCurrency !== displayCurrency) {
          setDisplayCurrency(converted.totals.displayCurrency);
        }
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          redirectToLogin();
        }
        // Never format platform-currency minor units as the previously chosen currency.
        setItinerary(updated);
        setDisplayCurrency(updated.totals.displayCurrency);
      }
    },
    [displayCurrency, itineraryId, redirectToLogin, setDisplayCurrency],
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BudgetBreakdownPanel
        totals={{ ...itinerary.totals, displayCurrency }}
        currencies={currencies}
        onDisplayChange={changeDisplay}
        isSwitching={isSwitching}
      />
      <LinkedBookingsPanel itinerary={itinerary} onItineraryChange={handleItineraryChange} />
    </div>
  );
}

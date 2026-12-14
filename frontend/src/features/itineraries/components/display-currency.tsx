'use client';

import * as React from 'react';
import { PLATFORM_CURRENCY } from '@/lib/format/money';

interface DisplayCurrencyContextValue {
  displayCurrency: string;
  setDisplayCurrency: (currency: string) => void;
}

const DisplayCurrencyContext = React.createContext<DisplayCurrencyContextValue | null>(null);

/**
 * Lifts the display currency above the detail page's client islands so the
 * budget switcher and the export control always agree. The choice is also
 * mirrored into `?display=` with `replaceState` — no storage, no navigation.
 */
export function DisplayCurrencyProvider({
  initialCurrency,
  children,
}: {
  initialCurrency: string;
  children: React.ReactNode;
}) {
  const [displayCurrency, setDisplayCurrencyState] = React.useState(
    initialCurrency.trim().toUpperCase() || PLATFORM_CURRENCY,
  );

  const setDisplayCurrency = React.useCallback((currency: string) => {
    const next = currency.trim().toUpperCase();
    if (!next) return;
    setDisplayCurrencyState(next);

    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('display', next);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const value = React.useMemo(
    () => ({ displayCurrency, setDisplayCurrency }),
    [displayCurrency, setDisplayCurrency],
  );

  return (
    <DisplayCurrencyContext.Provider value={value}>
      {children}
    </DisplayCurrencyContext.Provider>
  );
}

export function useDisplayCurrency(): DisplayCurrencyContextValue {
  const context = React.useContext(DisplayCurrencyContext);
  if (!context) {
    throw new Error('useDisplayCurrency must be used inside <DisplayCurrencyProvider>.');
  }
  return context;
}

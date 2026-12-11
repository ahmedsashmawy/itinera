import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Itinerary } from '../types';
import { BudgetSection } from '../components/budget-section';

const apiMock = vi.hoisted(() => ({ getItinerary: vi.fn() }));
const currencyMock = vi.hoisted(() => ({ displayCurrency: 'JPY', setDisplayCurrency: vi.fn() }));
const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));

vi.mock('../api', () => apiMock);
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../components/display-currency', () => ({ useDisplayCurrency: () => currencyMock }));
vi.mock('../components/budget-breakdown-panel', () => ({
  BudgetBreakdownPanel: ({ totals }: { totals: Itinerary['totals'] }) => (
    <span data-testid="totals">{JSON.stringify(totals)}</span>
  ),
}));
vi.mock('../components/linked-bookings-panel', () => ({
  LinkedBookingsPanel: ({
    onItineraryChange,
  }: {
    onItineraryChange: (next: Itinerary) => void;
  }) => (
    <button type="button" onClick={() => onItineraryChange(usdUpdate)}>
      emit updated itinerary
    </button>
  ),
}));

function itinerary(displayCurrency: string, grandTotalMinor: number): Itinerary {
  return {
    _id: 'itinerary-1',
    userId: 'u1',
    title: 'Cairo trip',
    countries: ['EG'],
    startDate: '2026-12-01',
    visibility: 'private',
    version: 1,
    days: [],
    transportCosts: [],
    isHidden: false,
    cityGroups: [],
    totals: {
      byCategory: [],
      byDay: [],
      transportMinor: 0,
      grandTotalMinor,
      displayCurrency,
      conversionAvailable: true,
    },
  };
}

const initial = itinerary('JPY', 1000);
const usdUpdate = itinerary('USD', 1234);
const converted = itinerary('JPY', 2345);

function renderSection() {
  return render(
    <BudgetSection itineraryId="itinerary-1" initialItinerary={initial} currencies={[]} />,
  );
}

describe('BudgetSection ITN-27 currency sync', () => {
  beforeEach(() => {
    apiMock.getItinerary.mockReset();
    currencyMock.displayCurrency = 'JPY';
    currencyMock.setDisplayCurrency.mockReset().mockImplementation((code: string) => {
      currencyMock.displayCurrency = code;
    });
    authMock.redirectToLogin.mockReset();
  });
  afterEach(cleanup);

  it('re-reads the linked/unlinked totals in the active display currency', async () => {
    apiMock.getItinerary.mockResolvedValue(converted);
    renderSection();

    fireEvent.click(screen.getByRole('button', { name: 'emit updated itinerary' }));

    await waitFor(() =>
      expect(apiMock.getItinerary).toHaveBeenCalledWith('itinerary-1', 'JPY'),
    );
    expect(screen.getByTestId('totals')).toHaveTextContent('"grandTotalMinor":2345');
    expect(screen.getByTestId('totals')).toHaveTextContent('"displayCurrency":"JPY"');
    expect(currencyMock.setDisplayCurrency).not.toHaveBeenCalled();
  });

  it('falls back to the response currency when the converted read fails', async () => {
    apiMock.getItinerary.mockRejectedValue(new Error('offline'));
    renderSection();

    fireEvent.click(screen.getByRole('button', { name: 'emit updated itinerary' }));

    await waitFor(() => expect(currencyMock.setDisplayCurrency).toHaveBeenCalledWith('USD'));
    expect(screen.getByTestId('totals')).toHaveTextContent('"grandTotalMinor":1234');
    expect(screen.getByTestId('totals')).toHaveTextContent('"displayCurrency":"USD"');
  });

  it('does not refetch when the mutation already used the display currency', async () => {
    currencyMock.displayCurrency = 'USD';
    renderSection();

    fireEvent.click(screen.getByRole('button', { name: 'emit updated itinerary' }));

    expect(apiMock.getItinerary).not.toHaveBeenCalled();
    expect(screen.getByTestId('totals')).toHaveTextContent('"grandTotalMinor":1234');
  });
});

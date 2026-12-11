import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItineraryDay } from '../types';
import { EditorTransportPanel } from '../components/editor-transport-panel';
import { FlightFinder } from '../components/flight-finder';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const apiMock = vi.hoisted(() => ({ getItineraryFlights: vi.fn() }));

vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('../api', () => apiMock);
// The reference pickers fetch their options; a plain stub keeps these tests about errors.
vi.mock('@/components/shared/reference-selects', () => ({
  CitySelect: ({ ariaLabel }: { ariaLabel: string }) => <span>{ariaLabel}</span>,
  CurrencySelect: ({ ariaLabel }: { ariaLabel: string }) => <span>{ariaLabel}</span>,
  fetchAllPages: vi.fn(async () => []),
}));

const DAY: ItineraryDay = {
  _id: 'day-1',
  order: 1,
  cityId: 'cairo',
  activities: [],
  budgets: [],
} as unknown as ItineraryDay;

/** The airport picker reads its options through React Query. */
function renderWithClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

beforeEach(() => {
  // Phones are never simulated here, so the pickers take the popover surface.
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
  toastMock.error.mockReset();
  apiMock.getItineraryFlights.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('GEN-02: itinerary editors show validation errors next to the field', () => {
  it('transport: names each missing field under it, with no toast and no save', () => {
    const onAdd = vi.fn();
    renderWithClient(
      <EditorTransportPanel
        transports={[]}
        days={[DAY]}
        cities={[]}
        currencies={[]}
        busy={false}
        cityName={(id) => id}
        onAdd={onAdd}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add transport cost' }));

    expect(screen.getByText('Choose the departure city.')).toBeInTheDocument();
    expect(screen.getByText('Choose the arrival city.')).toBeInTheDocument();
    const amount = screen.getByLabelText('Amount');
    expect(amount).toHaveAttribute('aria-invalid', 'true');
    expect(amount).toHaveAttribute('aria-describedby', 'transport-amount-error');
    expect(screen.getByText('Enter an amount.')).toHaveAttribute('id', 'transport-amount-error');
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('flight finder: flags the origin and the passenger mix inline, and does not search', () => {
    renderWithClient(
      <FlightFinder itineraryId="itinerary-1" airports={[]} hasDays defaultDate="2027-01-10" />,
    );

    // Infants is a −/+ stepper, so two clicks take it to 2 with a single adult.
    fireEvent.click(screen.getByRole('button', { name: 'Increase Infants' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase Infants' }));
    fireEvent.click(screen.getByRole('button', { name: 'Find flights' }));

    expect(screen.getByRole('button', { name: /From airport/ })).toHaveAttribute(
      'data-invalid',
      'true',
    );
    expect(screen.getByText('Choose the airport you fly from.')).toBeInTheDocument();
    expect(screen.getByText('There can be at most one infant per adult.')).toBeInTheDocument();
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(apiMock.getItineraryFlights).not.toHaveBeenCalled();
  });
});

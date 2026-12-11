import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
}));

const DAY: ItineraryDay = {
  _id: 'day-1',
  order: 1,
  cityId: 'cairo',
  activities: [],
  budgets: [],
} as unknown as ItineraryDay;

describe('GEN-02: itinerary editors show validation errors next to the field', () => {
  beforeEach(() => {
    toastMock.error.mockReset();
    apiMock.getItineraryFlights.mockReset();
  });
  afterEach(() => cleanup());

  it('transport: names each missing field under it, with no toast and no save', () => {
    const onAdd = vi.fn();
    render(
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
    render(
      <FlightFinder itineraryId="itinerary-1" airports={[]} hasDays defaultDate="2027-01-10" />,
    );

    fireEvent.change(screen.getByLabelText('Infants'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find flights' }));

    expect(screen.getByLabelText('From airport')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose the airport you fly from.')).toBeInTheDocument();
    expect(screen.getByText('There can be at most one infant per adult.')).toBeInTheDocument();
    expect(toastMock.error).not.toHaveBeenCalled();
    expect(apiMock.getItineraryFlights).not.toHaveBeenCalled();
  });
});

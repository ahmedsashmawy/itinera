import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import { ItineraryMetaForm } from '../components/itinerary-meta-form';

interface CountrySelectMockProps {
  value?: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}

vi.mock('@/components/shared/reference-selects', () => ({
  CountrySelect: ({ value, onChange, ariaLabel }: CountrySelectMockProps) => (
    <input
      aria-label={ariaLabel}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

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
  // Phones are never simulated here, so the date picker takes the popover surface.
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

describe('ItineraryMetaForm', () => {
  it('maps backend VALIDATION_FAILED details onto the matching field', async () => {
    const onSubmit = vi.fn(async () => {
      throw new ApiRequestError({
        statusCode: 400,
        error: 'VALIDATION_FAILED',
        message: 'That title is already in use.',
        details: [{ field: 'title', issue: 'That title is already in use.' }],
      });
    });

    render(
      <ItineraryMetaForm
        mode="create"
        countries={[{ _id: 'EG', name: 'Egypt', currency: 'EGP' }]}
        initial={{
          title: 'Cairo in December',
          countries: ['EG'],
          startDate: '2026-12-20',
          visibility: 'private',
        }}
        onSubmit={onSubmit}
        onCancelHref="/itineraries"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create itinerary' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('That title is already in use.', {
      selector: '#itinerary-title-error',
    })).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
  });
});

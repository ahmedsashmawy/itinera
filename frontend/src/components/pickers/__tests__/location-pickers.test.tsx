import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CityPicker, CountryPicker } from '../location-pickers';
import { PhoneField } from '../phone-field';

const COUNTRIES = [
  { _id: 'EG', name: 'Egypt', currency: 'EGP' },
  { _id: 'FR', name: 'France', currency: 'EUR' },
  { _id: 'JP', name: 'Japan', currency: 'JPY' },
];

const CITIES = [
  { _id: 'cairo', name: 'Cairo', countryCode: 'EG' },
  { _id: 'alexandria', name: 'Alexandria', countryCode: 'EG' },
  { _id: 'tokyo', name: 'Tokyo', countryCode: 'JP' },
];

vi.mock('@/components/shared/reference-selects', () => ({
  fetchAllPages: vi.fn(async (path: string) => {
    if (path === '/api/reference/countries') return COUNTRIES;
    if (path === '/api/reference/cities') return CITIES;
    return [];
  }),
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

beforeEach(() => {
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
  vi.restoreAllMocks();
});

describe('CountryPicker', () => {
  it('filters the list by search and selects the top match with Enter', async () => {
    const onChange = vi.fn();
    renderWithQuery(<CountryPicker label="Country" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /select country/i }));

    const search = await screen.findByRole('combobox', { name: /search countries/i });
    await screen.findByRole('option', { name: /egypt/i });

    fireEvent.change(search, { target: { value: 'jap' } });

    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Japan');

    fireEvent.keyDown(search, { key: 'Enter' });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('JP'));
  });
});

describe('CityPicker', () => {
  it('disables the trigger and explains why when no countryCode is given', () => {
    renderWithQuery(<CityPicker label="City" onChange={vi.fn()} />);

    const trigger = screen.getByRole('button', { name: /select city/i });
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute('title', 'Choose a country first');
    expect(screen.getByText('Choose a country first')).toBeInTheDocument();
  });

  it('filters cities by the countryCode and emits the selected id', async () => {
    const onChange = vi.fn();
    renderWithQuery(<CityPicker label="City" countryCode="EG" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /select city/i }));

    await screen.findByRole('combobox', { name: /search cities/i });
    expect(await screen.findByText('Cairo')).toBeInTheDocument();
    expect(screen.getByText('Alexandria')).toBeInTheDocument();
    expect(screen.queryByText('Tokyo')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Cairo'));

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('cairo'));
  });
});

describe('PhoneField', () => {
  it('emits an E.164 value for a valid Egyptian number', async () => {
    const onChange = vi.fn();
    renderWithQuery(<PhoneField label="Phone" defaultCountry="EG" onChange={onChange} />);

    const input = screen.getByRole('textbox', { name: 'Phone' });
    fireEvent.change(input, { target: { value: '+20 10 1234 5678' } });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('+201012345678'));
  });
});

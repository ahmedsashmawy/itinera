import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AirportPicker } from '../airport-picker';

const AIRPORTS = [
  {
    _id: 'CAI',
    name: 'Cairo International Airport',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'Africa/Cairo',
  },
  {
    _id: 'SPX',
    name: 'Cairo West Air Base',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'Africa/Cairo',
  },
  {
    _id: 'JFK',
    name: 'John F. Kennedy International Airport',
    cityId: 'new-york',
    countryCode: 'US',
    timeZone: 'America/New_York',
  },
];

const CITIES = [
  { _id: 'cairo', name: 'Cairo', countryCode: 'EG' },
  { _id: 'new-york', name: 'New York', countryCode: 'US' },
];

vi.mock('@/components/shared/reference-selects', () => ({
  fetchAllPages: vi.fn(async (path: string) => {
    if (path === '/api/airports') return AIRPORTS;
    if (path === '/api/reference/cities') return CITIES;
    return [];
  }),
}));

function renderPicker(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function openPicker() {
  fireEvent.click(screen.getByRole('button', { name: /city or airport/i }));
  return screen.findByRole('combobox', { name: /search airports/i });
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
  // Start every test with an empty recents cookie.
  document.cookie = 'itinera-recent-airports=; path=/; max-age=0';
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AirportPicker', () => {
  it('renders the label and the placeholder', () => {
    renderPicker(<AirportPicker label="From" onChange={vi.fn()} />);

    expect(screen.getByText('From')).toBeInTheDocument();
    expect(screen.getByText('City or airport')).toBeInTheDocument();
  });

  it('ranks the exact/prefix IATA match first when typing "cai"', async () => {
    renderPicker(<AirportPicker label="From" onChange={vi.fn()} />);

    const input = await openPicker();
    fireEvent.change(input, { target: { value: 'cai' } });

    const options = await screen.findAllByRole('option');
    expect(options.length).toBeGreaterThan(0);
    const first = options[0]!;
    expect(first.textContent).toContain('CAI');
    expect(first.textContent).toContain('Cairo');
  });

  it('highlights the best match while typing so Enter picks it', async () => {
    const onChange = vi.fn();
    renderPicker(<AirportPicker label="From" onChange={onChange} />);

    const input = await openPicker();
    fireEvent.change(input, { target: { value: 'cai' } });
    await screen.findAllByRole('option');

    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith('CAI'));
  });

  it('moves the highlight with the arrow keys', async () => {
    const onChange = vi.fn();
    renderPicker(<AirportPicker label="From" onChange={onChange} />);

    const input = await openPicker();
    await screen.findAllByRole('option');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
  });
});

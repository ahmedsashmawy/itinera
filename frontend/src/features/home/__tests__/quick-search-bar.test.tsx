import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QuickSearchBar } from '../quick-search-bar';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const AIRPORTS = [
  { _id: 'CAI', name: 'Cairo International', cityId: 'cairo', countryCode: 'EG', timeZone: 'Africa/Cairo' },
  { _id: 'JFK', name: 'New York JFK', cityId: 'new_york', countryCode: 'US', timeZone: 'America/New_York' },
];

const CITIES = [{ _id: 'cairo', name: 'Cairo', countryCode: 'EG' }];
const COUNTRIES = [{ _id: 'EG', name: 'Egypt', currency: 'EGP' }];

vi.mock('@/components/shared/reference-selects', () => ({
  fetchAllPages: vi.fn(async (path: string) => {
    if (path === '/api/airports') return AIRPORTS;
    if (path === '/api/reference/cities') return CITIES;
    if (path === '/api/reference/countries') return COUNTRIES;
    return [];
  }),
}));

function renderBar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <QuickSearchBar
          cities={CITIES}
          countries={COUNTRIES}
          defaultDepartureDate="2027-12-01"
          defaultCheckIn="2027-12-01"
          defaultCheckOut="2027-12-05"
        />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

function selectTab(name: string | RegExp) {
  const tab = screen.getByRole('tab', { name });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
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
  pushMock.mockReset();
  vi.unstubAllGlobals();
});

describe('QuickSearchBar', () => {
  it('renders picker segments and keeps the flights query params on submit', async () => {
    renderBar();

    expect(screen.getByRole('button', { name: /^departure airport/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^arrival airport/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^departure date/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^travellers/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /search flights/i }));

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith(
        '/flights?departureAirportId=CAI&arrivalAirportId=JFK&departureDate=2027-12-01&adults=1',
      ),
    );
  });

  it('keeps the hotels query params and blocks an incomplete stay', async () => {
    renderBar();
    selectTab('Hotels');

    fireEvent.click(await screen.findByRole('button', { name: /find stays/i }));

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith(
        '/hotels?cityId=cairo&checkIn=2027-12-01&checkOut=2027-12-05&guests=2',
      ),
    );
  });

  it('keeps the itinerary query params on explore', async () => {
    renderBar();
    selectTab('Public Itineraries');

    fireEvent.change(await screen.findByLabelText(/keyword or destination/i), {
      target: { value: 'Kyoto rail loop' },
    });
    fireEvent.click(screen.getByRole('button', { name: /explore/i }));

    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith(
        '/itineraries/explore?search=Kyoto+rail+loop',
      ),
    );
  });
});

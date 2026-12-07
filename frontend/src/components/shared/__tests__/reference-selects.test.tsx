import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '@/lib/api/types';
import {
  CitySelect,
  CountrySelect,
  CurrencySelect,
  fetchAllPages,
} from '../reference-selects';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fetchAllPages', () => {
  it('returns single-page items with one request', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        data: [{ _id: 'EG', name: 'Egypt', currency: 'EGP' }],
        meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const rows = await fetchAllPages<{ _id: string }>('/api/reference/countries');

    expect(rows).toEqual([{ _id: 'EG', name: 'Egypt', currency: 'EGP' }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/reference/countries?page=1');
  });

  it('iterates pages 1..totalPages for >10 rows without truncating and preserves order', async () => {
    const makeItems = (start: number, count: number) =>
      Array.from({ length: count }, (_, idx) => ({ id: start + idx }));

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('page=1')) {
        return jsonResponse({
          data: makeItems(1, 10),
          meta: { page: 1, limit: 10, total: 22, totalPages: 3 },
        });
      }
      if (url.endsWith('page=2')) {
        return jsonResponse({
          data: makeItems(11, 10),
          meta: { page: 2, limit: 10, total: 22, totalPages: 3 },
        });
      }
      if (url.endsWith('page=3')) {
        return jsonResponse({
          data: makeItems(21, 2),
          meta: { page: 3, limit: 10, total: 22, totalPages: 3 },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const rows = await fetchAllPages<{ id: number }>('/api/airports');

    expect(rows).toHaveLength(22);
    expect(rows.map((r) => r.id)).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('preserves existing query params and replaces any existing page param', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () =>
      jsonResponse({
        data: [{ id: 1 }],
        meta: { page: 1, limit: 10, total: 11, totalPages: 2 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await fetchAllPages('/api/admin/providers?status=active&page=9');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/admin/providers?status=active&page=1');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/admin/providers?status=active&page=2');
  });

  it('respects maxPages cap and propagates ApiRequestError when a subsequent page fails', async () => {
    const cappedMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(async () =>
      jsonResponse({
        data: [{ id: 1 }],
        meta: { page: 1, limit: 10, total: 100, totalPages: 10 },
      }),
    );
    vi.stubGlobal('fetch', cappedMock);

    const capped = await fetchAllPages<{ id: number }>('/api/reference/countries', 2);
    expect(capped).toHaveLength(2);
    expect(cappedMock).toHaveBeenCalledTimes(2);

    const failingMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          data: [{ id: 1 }],
          meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          { statusCode: 500, error: 'INTERNAL', message: 'Backend down', details: [] },
          500,
        ),
      );
    vi.stubGlobal('fetch', failingMock);

    await expect(fetchAllPages('/api/reference/countries')).rejects.toBeInstanceOf(ApiRequestError);
  });
});

describe('CountrySelect, CitySelect, CurrencySelect', () => {
  it('CountrySelect loads multi-page countries and emits selected _id', async () => {
    const page1 = Array.from({ length: 10 }, (_, idx) => ({
      _id: `C${idx}`,
      name: `Country ${idx}`,
      currency: 'USD',
    }));
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/reference/countries?page=1') {
        return jsonResponse({
          data: page1,
          meta: { page: 1, limit: 10, total: 11, totalPages: 2 },
        });
      }
      return jsonResponse({
        data: [{ _id: 'JP', name: 'Japan', currency: 'JPY' }],
        meta: { page: 2, limit: 10, total: 11, totalPages: 2 },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const onChange = vi.fn();
    renderWithQuery(<CountrySelect onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'Country' });
    await waitFor(() => expect(trigger).toBeEnabled());

    fireEvent.click(trigger);

    const japanOption = await screen.findByText('Japan');
    fireEvent.click(japanOption);

    expect(onChange).toHaveBeenCalledWith('JP');
  });

  it('CitySelect never sends countryCode query param and filters client-side', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toBe('/api/reference/cities?page=1');
      return jsonResponse({
        data: [
          { _id: 'cairo', name: 'Cairo', countryCode: 'EG' },
          { _id: 'alexandria', name: 'Alexandria', countryCode: 'EG' },
          { _id: 'tokyo', name: 'Tokyo', countryCode: 'JP' },
        ],
        meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const onChange = vi.fn();
    renderWithQuery(<CitySelect countryCode="eg" onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'City' });
    await waitFor(() => expect(trigger).toBeEnabled());

    fireEvent.click(trigger);

    expect(await screen.findByText('Cairo')).toBeInTheDocument();
    expect(screen.getByText('Alexandria')).toBeInTheDocument();
    expect(screen.queryByText('Tokyo')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Cairo'));
    expect(onChange).toHaveBeenCalledWith('cairo');
  });

  it('CurrencySelect renders decimal exponents and emits currency code', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        data: [
          { code: 'JPY', exponent: 0 },
          { code: 'USD', exponent: 2 },
        ],
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const onChange = vi.fn();
    renderWithQuery(<CurrencySelect onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'Currency' });
    await waitFor(() => expect(trigger).toBeEnabled());

    fireEvent.click(trigger);

    expect(await screen.findByText('0 decimals')).toBeInTheDocument();
    expect(screen.getByText('2 decimals')).toBeInTheDocument();

    fireEvent.click(screen.getByText('JPY'));
    expect(onChange).toHaveBeenCalledWith('JPY');
  });
});

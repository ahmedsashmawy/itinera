import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { JobLeaseService } from '../../src/common/leases/job-lease.service';
import { ExchangeRate } from '../../src/database/schemas/exchange-rate.schema';
import { FxService, crossRate } from '../../src/modules/fx/fx.service';
import { CurrencyService } from '../../src/modules/reference/currency.service';

function makeFxHarness(
  initialDoc: { date: string; base: string; rates: Record<string, number>; fetchedAt: Date } | null,
  platformCurrency = 'USD',
) {
  let stored = initialDoc;
  const updateOne = jest.fn().mockImplementation((filter: { date: string; base: string }, update: { $set: { rates: Record<string, number>; fetchedAt: Date } }) => ({
    exec: jest.fn().mockImplementation(async () => {
      stored = {
        date: filter.date,
        base: filter.base,
        rates: update.$set.rates,
        fetchedAt: update.$set.fetchedAt,
      };
      return { acknowledged: true };
    }),
  }));

  const findOne = jest.fn().mockImplementation(() => ({
    sort: () => ({
      lean: () => ({
        exec: async () => stored,
      }),
    }),
  }));

  const model = { findOne, updateOne } as unknown as Model<ExchangeRate>;
  const currencies = {
    getSupportedCodes: jest.fn().mockResolvedValue(['EGP', 'EUR', 'JPY', 'USD']),
    convertMinor: jest.fn((amountMinor: number, _from: string, _to: string, rate: number) =>
      Math.round((amountMinor * rate * 1) / 100),
    ),
  } as unknown as CurrencyService;

  const leases = {
    runIfAcquired: jest.fn(async (_job: string, _ttl: number, fn: () => Promise<void>) => {
      await fn();
      return true;
    }),
  } as unknown as JobLeaseService;

  const config = {
    get: jest.fn((key: string) => {
      if (key === 'PLATFORM_CURRENCY') return platformCurrency;
      if (key === 'FX_API_BASE') return 'https://api.fxratesapi.com';
      return undefined;
    }),
  } as unknown as ConfigService;

  const service = new FxService(model, currencies, leases, config);
  return { service, findOne, updateOne, getStored: () => stored };
}

describe('FxService (ITN-18 cache & fallback)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('normalises ISO timestamps from FXRatesAPI to YYYY-MM-DD and preserves missing per-code cached rates', async () => {
    const staleDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const { service, getStored } = makeFxHarness({
      date: '2026-11-17',
      base: 'USD',
      rates: { EGP: 50, EUR: 0.9, JPY: 150, USD: 1 },
      fetchedAt: staleDate,
    });

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        date: '2026-11-18T16:07:00.000Z',
        base: 'USD',
        // Omit EUR upstream to verify per-code fallback from the prior snapshot.
        rates: { EGP: 53.5, JPY: 159, USD: 1 },
      }),
    }) as typeof fetch;

    const snapshot = await service.getRates();
    expect(snapshot?.date).toBe('2026-11-18');
    expect(getStored()?.date).toBe('2026-11-18');
    expect(snapshot?.rates).toEqual({ EGP: 53.5, EUR: 0.9, JPY: 159, USD: 1 });
  });

  it('falls back to the last cached row when the provider fails, and returns null if no cache exists', async () => {
    const staleDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const withCache = makeFxHarness({
      date: '2026-11-17',
      base: 'USD',
      rates: { EGP: 50, JPY: 150, USD: 1 },
      fetchedAt: staleDate,
    });

    global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as typeof fetch;

    const cached = await withCache.service.getRates();
    expect(cached?.date).toBe('2026-11-17');
    expect(cached?.rates.JPY).toBe(150);

    const empty = makeFxHarness(null);
    expect(await empty.service.getRates()).toBeNull();
    expect(await empty.service.convert(1000, 'USD', 'JPY')).toBeNull();
  });

  it('coalesces concurrent in-process refreshes into one upstream request', async () => {
    const { service } = makeFxHarness(null);
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        date: '2026-11-18T12:00:00.000Z',
        base: 'USD',
        rates: { EGP: 53, EUR: 0.91, JPY: 159, USD: 1 },
      }),
    });
    global.fetch = fetchMock as typeof fetch;

    await Promise.all([service.getRates(), service.getRates(), service.getRates()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses a fresh snapshot whose provider base differs from PLATFORM_CURRENCY (EGP)', async () => {
    const { service, findOne } = makeFxHarness(
      {
        date: '2026-11-18',
        base: 'USD',
        rates: { EGP: 53.5, EUR: 0.91, JPY: 159, USD: 1 },
        fetchedAt: new Date(),
      },
      'EGP',
    );

    global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as typeof fetch;
    const snapshot = await service.getRates();

    expect(snapshot).not.toBeNull();
    expect(snapshot?.base).toBe('USD');
    expect(snapshot?.rates.EGP).toBe(53.5);
    expect(global.fetch).not.toHaveBeenCalled();
    // latest() must not filter on the configured base.
    expect(findOne).toHaveBeenCalledWith({});
  });

  it('stores the provider base and pins its rate to 1 when EGP is requested but USD is returned', async () => {
    const staleDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const { service, getStored } = makeFxHarness(
      {
        date: '2026-11-17',
        base: 'USD',
        rates: { EGP: 50, EUR: 0.9, JPY: 150, USD: 1 },
        fetchedAt: staleDate,
      },
      'EGP',
    );

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        date: '2026-11-18T12:00:00.000Z',
        base: 'USD',
        // USD is the actual base but is omitted upstream; the service must inject rate 1.
        rates: { EGP: 53.5, EUR: 0.91, JPY: 159 },
      }),
    }) as typeof fetch;

    const snapshot = await service.getRates();
    expect(snapshot).not.toBeNull();
    expect(snapshot?.base).toBe('USD');
    expect(snapshot?.rates).toEqual({ EGP: 53.5, EUR: 0.91, JPY: 159, USD: 1 });
    expect(getStored()?.base).toBe('USD');

    const usdToEgp = await service.getRate('USD', 'EGP');
    expect(usdToEgp?.rate).toBe(53.5);
    const egpToUsd = await service.getRate('EGP', 'USD');
    expect(egpToUsd?.rate).toBeCloseTo(1 / 53.5);
  });

  it('computes cross rates safely, treating the snapshot base as 1', () => {
    expect(crossRate({ USD: 1, EGP: 50, JPY: 150 }, 'EGP', 'JPY')).toBe(3);
    expect(crossRate({ EGP: 50, JPY: 150 }, 'USD', 'EGP', 'USD')).toBe(50);
    expect(crossRate({ USD: 1 }, 'USD', 'JPY')).toBeNull();
  });
});

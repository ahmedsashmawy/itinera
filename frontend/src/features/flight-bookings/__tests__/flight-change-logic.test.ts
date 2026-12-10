import { describe, expect, it } from 'vitest';
import {
  buildChangePayload,
  buildChangeSearchQuery,
  changeBlockReasonFor,
  classifyChangeResult,
  estimateChangeFare,
  isStripeClientSecret,
  localDateIso,
  mapChangeError,
  pollPaymentStatus,
  type ChangeBooking,
  type ChangeFlightResult,
  type ChangeSelection,
} from '../flight-change-logic';

const oneWay: ChangeBooking = {
  bookingId: 'a'.repeat(24),
  reference: 'TRV-0001',
  type: 'one_way',
  totalMinor: 45_000,
  passengerCounts: { adults: 2, children: 1, infants: 1 },
  segments: [{ departureAirportId: 'CAI', arrivalAirportId: 'JFK', cabinClass: 'economy' }],
};

const roundTrip: ChangeBooking = {
  ...oneWay,
  type: 'round_trip',
  segments: [
    { departureAirportId: 'CAI', arrivalAirportId: 'JFK', cabinClass: 'economy' },
    { departureAirportId: 'JFK', arrivalAirportId: 'CAI', cabinClass: 'economy' },
  ],
};

const outbound: ChangeSelection = {
  flightId: 'b'.repeat(24),
  cabinId: 'c'.repeat(24),
  priceMinor: 20_000,
};
const inbound: ChangeSelection = {
  flightId: 'd'.repeat(24),
  cabinId: 'e'.repeat(24),
  priceMinor: 18_000,
};

describe('FLT-27 change search and payload', () => {
  it('locks route, cabin and passenger counts without sending passengers', () => {
    const query = new URLSearchParams(buildChangeSearchQuery(oneWay, '2026-12-20'));
    expect(query.get('departureAirportId')).toBe('CAI');
    expect(query.get('arrivalAirportId')).toBe('JFK');
    expect(query.get('cabinClass')).toBe('economy');
    expect(query.get('adults')).toBe('2');
    expect(query.get('children')).toBe('1');
    expect(query.get('infants')).toBe('1');
    expect(query.has('passengers')).toBe(false);
    expect(query.has('returnDate')).toBe(false);
  });

  it('adds returnDate only for a round trip', () => {
    const query = new URLSearchParams(buildChangeSearchQuery(roundTrip, '2026-12-20', '2026-12-27'));
    expect(query.get('returnDate')).toBe('2026-12-27');
    expect(new URLSearchParams(buildChangeSearchQuery(oneWay, '2026-12-20', '2026-12-27')).has('returnDate')).toBe(false);
  });

  it('builds one segment for one-way and two ordered segments for round trips', () => {
    expect(buildChangePayload([outbound], 'one_way')).toEqual({
      segments: [{ flightId: outbound.flightId, cabinId: outbound.cabinId }],
    });
    expect(buildChangePayload([outbound, inbound], 'round_trip')).toEqual({
      segments: [
        { flightId: outbound.flightId, cabinId: outbound.cabinId },
        { flightId: inbound.flightId, cabinId: inbound.cabinId },
      ],
    });
    expect(() => buildChangePayload([outbound], 'round_trip')).toThrow(/Select 2 flights/);
    expect(() => buildChangePayload([outbound, inbound], 'one_way')).toThrow(/Select 1 flight/);
    expect(() => buildChangePayload([{ ...outbound, cabinId: '' }], 'one_way')).toThrow(/flight and a cabin/);
  });

  it('formats a date in the departure airport zone', () => {
    expect(localDateIso('2026-12-11T01:30:00Z', 'Africa/Cairo')).toBe('2026-12-11');
    expect(localDateIso('2026-12-11T23:30:00Z', 'America/New_York')).toBe('2026-12-11');
  });

  it('only mounts Stripe Elements for a real client secret shape', () => {
    expect(isStripeClientSecret('pi_3Qabc123_secret_DEF456')).toBe(true);
    expect(isStripeClientSecret('pi_local_6b1b20_secret_abc')).toBe(false);
    expect(isStripeClientSecret(undefined)).toBe(false);
  });

  it('blocks changes after departure or while a change is pending', () => {
    const now = new Date('2026-12-10T12:00:00.000Z');
    const future = {
      ...oneWay,
      segments: [{ ...oneWay.segments[0]!, departureUtc: '2026-12-20T08:30:00.000Z' }],
    };
    expect(changeBlockReasonFor(future, now)).toBe('');
    expect(changeBlockReasonFor({ ...future, changePending: { expiresAt: '2026-12-10T12:10:00Z' } }, now)).toContain('already in progress');
    expect(
      changeBlockReasonFor(
        { ...future, segments: [{ ...future.segments[0]!, departureUtc: '2026-12-01T08:30:00Z' }] },
        now,
      ),
    ).toContain('Departure has passed');
  });
});

describe('FLT-27 fare preview', () => {
  it('estimates the new total with infant fares and returns the delta', () => {
    const fare = estimateChangeFare([outbound], oneWay.passengerCounts, oneWay.totalMinor);
    // 2 adults + 1 child at 20000, 1 infant at 10% = 62000; current 45000.
    expect(fare.estimatedTotalMinor).toBe(62_000);
    expect(fare.deltaMinor).toBe(17_000);

    const cheaper = estimateChangeFare([outbound, inbound], roundTrip.passengerCounts, 140_000);
    expect(cheaper.estimatedTotalMinor).toBe(117_800);
    expect(cheaper.deltaMinor).toBe(-22_200);
  });
});

describe('FLT-27 response branches', () => {
  const base = (overrides: Partial<ChangeFlightResult>): ChangeFlightResult => ({
    bookingId: oneWay.bookingId,
    status: 'confirmed',
    settled: true,
    deltaMinor: 0,
    totalMinor: 45_000,
    ...overrides,
  });

  it('classifies same-fare, refund and higher-fare intents', () => {
    expect(classifyChangeResult(base({}))).toEqual({ kind: 'same', totalMinor: 45_000 });
    expect(
      classifyChangeResult(
        base({ deltaMinor: -5_000, totalMinor: 40_000, refundId: 'f'.repeat(24), refundStatus: 'pending' }),
      ),
    ).toEqual({
      kind: 'refund',
      totalMinor: 40_000,
      refundId: 'f'.repeat(24),
      refundStatus: 'pending',
    });
    expect(
      classifyChangeResult(
        base({
          settled: false,
          deltaMinor: 7_000,
          newTotalMinor: 52_000,
          paymentId: 'p'.repeat(24),
          clientSecret: 'pi_secret',
          paymentStatus: 'requires_payment_method',
          expiresAt: '2026-12-10T21:00:00.000Z',
        }),
      ),
    ).toMatchObject({
      kind: 'payment',
      paymentId: 'p'.repeat(24),
      clientSecret: 'pi_secret',
      deltaMinor: 7_000,
      newTotalMinor: 52_000,
    });
    expect(classifyChangeResult(base({ settled: false, deltaMinor: 0 }))).toEqual({
      kind: 'unexpected',
    });
  });
});

describe('FLT-27 error mapping', () => {
  it('translates the codes the change route can return', () => {
    expect(mapChangeError({ status: 401, code: 'AUTH_REQUIRED' })).toMatchObject({ login: true });
    expect(mapChangeError({ code: 'INSUFFICIENT_SEATS' })).toMatchObject({
      refresh: false,
      message: expect.stringContaining('seats were taken'),
    });
    expect(mapChangeError({ code: 'FLIGHT_DEPARTING' })).toMatchObject({
      refresh: true,
      message: expect.stringContaining('departed'),
    });
    expect(mapChangeError({ code: 'VERSION_CONFLICT', message: 'Cannot change a flight after departure.' })).toMatchObject({
      refresh: true,
      message: expect.stringContaining('departed'),
    });
    expect(mapChangeError({ code: 'VERSION_CONFLICT', message: 'A change is in progress.' })).toMatchObject({
      refresh: true,
      message: expect.stringContaining('changed while you were choosing'),
    });
    expect(mapChangeError({ status: 500, message: 'Backend failed' }).message).toBe('Backend failed');
    expect(mapChangeError({}).message).toContain('could not be changed');
  });
});

describe('FLT-27 payment polling', () => {
  it('polls until the server reports success', async () => {
    const statuses = ['pending', 'succeeded'];
    let tick = 0;
    const outcome = await pollPaymentStatus('p'.repeat(24), {
      fetcher: async () => ({ status: statuses[Math.min(tick++, statuses.length - 1)]! }),
      intervalMs: 0,
      timeoutMs: 10_000,
      sleep: async () => {},
    });
    expect(outcome).toBe('succeeded');
    expect(tick).toBe(2);
  });

  it('reports failure, timeout and never trusts the browser result alone', async () => {
    expect(
      await pollPaymentStatus('p', {
        fetcher: async () => ({ status: 'failed' }),
        sleep: async () => {},
      }),
    ).toBe('failed');
    let now = 0;
    expect(
      await pollPaymentStatus('p', {
        fetcher: async () => ({ status: 'pending' }),
        timeoutMs: 2,
        intervalMs: 1,
        now: () => (now += 1),
        sleep: async () => {},
      }),
    ).toBe('timeout');
  });
});

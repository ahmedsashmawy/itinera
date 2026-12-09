import { describe, expect, it } from 'vitest';
import {
  bookingTotalMinor,
  estimateFareTotalMinor,
  expectedPassengerType,
  extraBagPricesFor,
  fareMinorFor,
  maxBagKgFor,
  maxExtraBagsFor,
  seatCountFor,
  validateComposition,
} from '../pricing';
import type { BaggageSnapshot, HoldSegment, PassengerFareRequest } from '../types';

const BAGGAGE: BaggageSnapshot = {
  freeBags: 1,
  maxBagKg: 23,
  extraBagPriceMinor: 5_000,
  maxExtraBags: 3,
};

function segment(overrides: Partial<BaggageSnapshot> = {}): HoldSegment {
  return {
    flightId: '6708f1a1c2b3d4e5f6071829',
    cabinId: '6708f1a1c2b3d4e5f607182a',
    cabinClass: 'economy',
    departureUtc: '2026-12-01T08:00:00.000Z',
    arrivalUtc: '2026-12-01T14:00:00.000Z',
    departureTimeZone: 'Africa/Cairo',
    arrivalTimeZone: 'America/New_York',
    priceMinor: 24_000,
    baggage: { ...BAGGAGE, ...overrides },
  };
}

describe('flight pricing mirror (FLT-12, FLT-19)', () => {
  it('charges infants 10% of the cabin fare, rounded to the minor unit', () => {
    expect(fareMinorFor(24_000, 'adult')).toBe(24_000);
    expect(fareMinorFor(24_000, 'child')).toBe(24_000);
    expect(fareMinorFor(24_000, 'infant')).toBe(2_400);
    expect(fareMinorFor(19_999, 'infant')).toBe(2_000);
    expect(fareMinorFor(0, 'infant')).toBe(0);
  });

  it('adds every extra bag on every segment', () => {
    const passengers: PassengerFareRequest[] = [
      { passengerType: 'adult', extraBags: [{ weightKg: 23 }, { weightKg: 10 }] },
      { passengerType: 'infant' },
    ];
    const oneWay = bookingTotalMinor(
      [{ priceMinor: 24_000, baggage: BAGGAGE }],
      passengers,
    );
    // 24,000 + 2 × 5,000 + 2,400
    expect(oneWay).toBe(36_400);

    const roundTrip = bookingTotalMinor(
      [
        { priceMinor: 24_000, baggage: BAGGAGE },
        { priceMinor: 30_000, baggage: BAGGAGE },
      ],
      passengers,
    );
    expect(roundTrip).toBe(oneWay + 30_000 + 10_000 + 3_000);
  });

  it('estimates the fare before baggage terms exist', () => {
    expect(
      estimateFareTotalMinor([24_000], { adults: 2, children: 1, infants: 1 }),
    ).toBe(3 * 24_000 + 2_400);
    expect(
      estimateFareTotalMinor([24_000, 30_000], { adults: 1, children: 0, infants: 0 }),
    ).toBe(54_000);
  });

  it('counts one seat per adult and child, none per infant', () => {
    expect(seatCountFor({ adults: 2, children: 1, infants: 3 })).toBe(3);
  });

  it('enforces the composition rules the hold endpoint applies', () => {
    expect(validateComposition({ adults: 1, children: 0, infants: 0 })).toBeNull();
    expect(validateComposition({ adults: 0, children: 0, infants: 0 })).toMatch(/at least one/i);
    expect(validateComposition({ adults: 1, children: 0, infants: 2 })).toMatch(/infants/i);
    expect(validateComposition({ adults: 5, children: 4, infants: 1 })).toMatch(/at most 9/i);
  });

  it('derives the passenger type from the age on the departure date', () => {
    expect(expectedPassengerType('2014-12-01', '2026-12-01')).toBe('adult');
    expect(expectedPassengerType('2014-12-02', '2026-12-01')).toBe('child');
    expect(expectedPassengerType('2015-12-01', '2026-12-01')).toBe('child');
    expect(expectedPassengerType('2024-12-02', '2026-12-01')).toBe('infant');
    expect(expectedPassengerType('2025-12-01', '2026-12-01')).toBe('infant');
    expect(expectedPassengerType('not-a-date', '2026-12-01')).toBeNull();
  });

  it('uses the tightest baggage terms across the legs', () => {
    const legs = [
      segment(),
      segment({ maxBagKg: 20, freeBags: 0, maxExtraBags: 2, extraBagPriceMinor: 4_000 }),
    ];
    expect(maxBagKgFor(legs)).toBe(20);
    expect(maxExtraBagsFor(legs)).toBe(2);
    expect(maxBagKgFor([])).toBe(0);
    expect(maxExtraBagsFor([])).toBe(0);
    expect(extraBagPricesFor(legs)).toEqual([5_000, 4_000]);
  });
});

import {
  ageYearsOn,
  assertPassengerTypeMatchesAge,
  bookingTotalMinor,
  extraBagFeeMinor,
  fareMinorFor,
  passengerTotalMinor,
  passengerTypeForAge,
  seatCountFor,
  segmentTotalMinor,
  validateComposition,
} from '../../src/modules/flights/pricing/flight-pricing';
import type { BaggageTerms, PassengerFareRequest } from '../../src/modules/flights/pricing/flight-pricing';

/**
 * `docs/plan/P4.md` 6, unit list: hold arithmetic, the infant's 10%, baggage
 * fees and the passenger composition rules. The race and transaction tests need
 * a database and belong to the e2e suite.
 */

const ECONOMY_BAGGAGE: BaggageTerms = {
  freeBags: 1,
  maxBagKg: 23,
  extraBagPriceMinor: 2500,
  maxExtraBags: 2,
};

const adult: PassengerFareRequest = { passengerType: 'adult' };
const child: PassengerFareRequest = { passengerType: 'child' };
const infant: PassengerFareRequest = { passengerType: 'infant' };

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code ?? 'NO_CODE';
  }
  return 'DID_NOT_THROW';
}

describe('fareMinorFor', () => {
  it('charges adults and children the full cabin fare', () => {
    expect(fareMinorFor(24000, 'adult')).toBe(24000);
    expect(fareMinorFor(24000, 'child')).toBe(24000);
  });

  it('charges an infant 10% of the fare, rounded to the nearest minor unit', () => {
    expect(fareMinorFor(24000, 'infant')).toBe(2400);
    expect(fareMinorFor(19999, 'infant')).toBe(2000);
    expect(fareMinorFor(19994, 'infant')).toBe(1999);
  });

  it('refuses a fractional or negative fare', () => {
    expect(codeOf(() => fareMinorFor(100.5, 'adult'))).toBe('VALIDATION_FAILED');
    expect(codeOf(() => fareMinorFor(-1, 'adult'))).toBe('VALIDATION_FAILED');
  });
});

describe('seatCountFor', () => {
  it('gives every adult and child a seat and every infant none', () => {
    expect(seatCountFor([adult, child, infant, infant])).toBe(2);
    expect(seatCountFor([adult, infant])).toBe(1);
  });

  it('is the number the hold reserves', () => {
    expect(seatCountFor([adult, adult, child])).toBe(3);
  });
});

describe('extraBagFeeMinor', () => {
  it('charges the airline price per extra bag', () => {
    expect(extraBagFeeMinor([{ weightKg: 20 }, { weightKg: 23 }], ECONOMY_BAGGAGE)).toBe(5000);
  });

  it('charges nothing when no extra bag is bought', () => {
    expect(extraBagFeeMinor([], ECONOMY_BAGGAGE)).toBe(0);
  });

  it('refuses more bags than the airline allows', () => {
    const three = [{ weightKg: 10 }, { weightKg: 10 }, { weightKg: 10 }];
    expect(codeOf(() => extraBagFeeMinor(three, ECONOMY_BAGGAGE))).toBe('VALIDATION_FAILED');
  });

  it('refuses a bag heavier than the cabin allowance', () => {
    expect(codeOf(() => extraBagFeeMinor([{ weightKg: 24 }], ECONOMY_BAGGAGE))).toBe(
      'VALIDATION_FAILED',
    );
    expect(codeOf(() => extraBagFeeMinor([{ weightKg: 0 }], ECONOMY_BAGGAGE))).toBe(
      'VALIDATION_FAILED',
    );
  });
});

describe('totals', () => {
  it('adds one passenger fare and their baggage', () => {
    const fare = passengerTotalMinor(24000, { passengerType: 'adult', extraBags: [{ weightKg: 20 }] }, ECONOMY_BAGGAGE);
    expect(fare).toBe(26500);
  });

  it('sums a segment: two adults at full fare, one infant at 10%, one child seat', () => {
    const total = segmentTotalMinor(
      { priceMinor: 24000, baggage: ECONOMY_BAGGAGE },
      [{ passengerType: 'adult' }, { passengerType: 'adult' }, child, infant],
    );
    expect(total).toBe(24000 + 24000 + 24000 + 2400);
  });

  it('charges every segment of a round trip', () => {
    const outbound = { priceMinor: 24000, baggage: ECONOMY_BAGGAGE };
    const inbound = { priceMinor: 30000, baggage: ECONOMY_BAGGAGE };
    expect(bookingTotalMinor([outbound], [adult, infant])).toBe(24000 + 2400);
    expect(bookingTotalMinor([outbound, inbound], [adult, infant])).toBe(
      24000 + 2400 + 30000 + 3000,
    );
  });

  it('charges baggage once per passenger, not once per segment', () => {
    const baggage = ECONOMY_BAGGAGE;
    const passenger = { passengerType: 'adult' as const, extraBags: [{ weightKg: 20 }] };
    const both = bookingTotalMinor(
      [
        { priceMinor: 10000, baggage },
        { priceMinor: 10000, baggage },
      ],
      [passenger],
    );
    expect(both).toBe(10000 + 2500 + 10000 + 2500);
  });
});

describe('age and passenger type', () => {
  it('counts whole years only after the birthday has passed', () => {
    expect(ageYearsOn('2014-11-17', '2026-11-17')).toBe(12);
    expect(ageYearsOn('2014-11-18', '2026-11-17')).toBe(11);
    expect(ageYearsOn('2024-11-17', '2026-11-17')).toBe(2);
  });

  it('maps 12+ to adult, 2-11 to child and under 2 to infant', () => {
    expect(passengerTypeForAge(45)).toBe('adult');
    expect(passengerTypeForAge(12)).toBe('adult');
    expect(passengerTypeForAge(11)).toBe('child');
    expect(passengerTypeForAge(2)).toBe('child');
    expect(passengerTypeForAge(1)).toBe('infant');
    expect(passengerTypeForAge(0)).toBe('infant');
  });

  it('refuses a date of birth after the departure date', () => {
    expect(codeOf(() => ageYearsOn('2027-01-01', '2026-11-17'))).toBe('VALIDATION_FAILED');
  });

  it('refuses a calendar date that is not YYYY-MM-DD', () => {
    expect(codeOf(() => ageYearsOn('17/11/2014', '2026-11-17'))).toBe('VALIDATION_FAILED');
  });

  it('refuses a day that the month does not have', () => {
    expect(codeOf(() => ageYearsOn('2000-02-31', '2026-11-17'))).toBe('VALIDATION_FAILED');
    expect(codeOf(() => ageYearsOn('2000-13-01', '2026-11-17'))).toBe('VALIDATION_FAILED');
  });

  it('re-checks the entered type against the date of birth at completion', () => {
    expect(() =>
      assertPassengerTypeMatchesAge({ dob: '2014-01-01', passengerType: 'adult' }, '2026-11-17'),
    ).not.toThrow();
    expect(() =>
      assertPassengerTypeMatchesAge({ dob: '2015-01-01', passengerType: 'infant' }, '2026-11-17'),
    ).toThrow(/must be child/);
    expect(() =>
      assertPassengerTypeMatchesAge({ dob: '2014-01-01', passengerType: 'child' }, '2026-11-17'),
    ).toThrow(/must be adult/);
  });
});

describe('validateComposition', () => {
  it('accepts at least one adult with no more infants than adults', () => {
    expect(() => validateComposition(['adult'])).not.toThrow();
    expect(() => validateComposition(['adult', 'adult', 'infant', 'infant'])).not.toThrow();
    expect(() => validateComposition(['adult', 'child', 'infant'])).not.toThrow();
  });

  it('refuses a booking without an adult', () => {
    expect(codeOf(() => validateComposition([]))).toBe('VALIDATION_FAILED');
    expect(codeOf(() => validateComposition(['child', 'infant']))).toBe('VALIDATION_FAILED');
  });

  it('refuses more infants than adults', () => {
    expect(codeOf(() => validateComposition(['adult', 'infant', 'infant']))).toBe(
      'VALIDATION_FAILED',
    );
  });

  it('refuses more than nine passengers', () => {
    const ten = Array.from({ length: 10 }, () => 'adult' as const);
    expect(() => validateComposition(ten.slice(0, 9))).not.toThrow();
    expect(codeOf(() => validateComposition(ten))).toBe('VALIDATION_FAILED');
  });
});

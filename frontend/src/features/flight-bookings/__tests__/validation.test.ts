import { describe, expect, it } from 'vitest';
import { buildPassengerSchema, type PassengerFormValues } from '../validation';

const DEPARTURE = '2026-12-10';

function schema() {
  return buildPassengerSchema({ localDepartureDate: DEPARTURE, maxBagKg: 23, maxExtraBags: 3 });
}

function values(overrides: Partial<PassengerFormValues['passengers'][number]>) {
  return {
    passengers: [
      {
        name: 'Mona Hassan',
        dob: '1990-04-12',
        passengerType: 'adult' as const,
        passportNo: 'A12345678',
        extraBags: [],
        ...overrides,
      },
    ],
  };
}

describe('passenger schema (FLT-12, FLT-19)', () => {
  it('accepts a passenger whose date of birth matches the selected type', () => {
    expect(schema().safeParse(values({})).success).toBe(true);
    expect(
      schema().safeParse(values({ dob: '2026-01-05', passengerType: 'infant' })).success,
    ).toBe(true);
  });

  it('rejects a date of birth after the departure date', () => {
    const result = schema().safeParse(values({ dob: '2027-01-01' }));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ['passengers', 0, 'dob'],
          message: 'Date of birth cannot be after the departure date.',
        }),
      ]),
    );
  });

  it('still rejects a valid date that makes the passenger another type', () => {
    const result = schema().safeParse(values({ dob: '2024-12-01', passengerType: 'adult' }));
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toContain('child');
  });
});

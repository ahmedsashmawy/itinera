import {
  assertChronology,
  assertDistinctAirports,
  assertUniqueCabinClasses,
  durationMinutes,
  DEPARTURE_GUARD_MS,
} from '../../src/modules/flights/flight-validation';

/** FLT-03 and FLT-04 as pure functions, with no database in the way. */
describe('Flight validation (FLT-03, FLT-04)', () => {
  const now = new Date('2026-11-18T12:00:00Z');
  const departure = new Date('2026-12-01T08:00:00Z');
  const arrival = new Date('2026-12-01T19:00:00Z');

  it('refuses the same airport twice', () => {
    expect(() => assertDistinctAirports('CAI', 'CAI')).toThrow(/must differ/);
    expect(() => assertDistinctAirports('CAI', 'JFK')).not.toThrow();
  });

  it('refuses an arrival that is not strictly after departure', () => {
    expect(() => assertChronology(departure, departure, now)).toThrow(/after departure/);
    expect(() => assertChronology(departure, new Date(departure.getTime() - 1), now)).toThrow(
      /after departure/,
    );
    expect(() => assertChronology(departure, arrival, now)).not.toThrow();
  });

  it('refuses a departure in the past or inside the cron guard window', () => {
    expect(() => assertChronology(new Date(now.getTime() - 1), arrival, now)).toThrow(/future/);
    expect(() =>
      assertChronology(new Date(now.getTime() + DEPARTURE_GUARD_MS - 1), arrival, now),
    ).toThrow(/future/);
    expect(() =>
      assertChronology(new Date(now.getTime() + DEPARTURE_GUARD_MS + 1), arrival, now),
    ).not.toThrow();
  });

  it('reports duration as whole minutes', () => {
    expect(durationMinutes(departure, arrival)).toBe(660);
    expect(durationMinutes(departure, new Date(departure.getTime() + 90_000))).toBe(2);
  });

  it('accepts each fixed cabin class once and nothing else', () => {
    expect(() => assertUniqueCabinClasses(['economy', 'premium_economy', 'business', 'first'])).not.toThrow();
    expect(() => assertUniqueCabinClasses(['economy', 'economy'])).toThrow(/already defined/);
    expect(() => assertUniqueCabinClasses(['business', 'premium_economy'])).not.toThrow();
    expect(() => assertUniqueCabinClasses(['luxury' as never])).toThrow(/Unknown cabin class/);
  });
});

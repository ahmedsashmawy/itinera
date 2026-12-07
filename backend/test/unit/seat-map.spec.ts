import {
  generateSeatNumbers,
  isSeatWithinCapacity,
  SEAT_LETTERS,
  SEATS_PER_ROW,
} from '../../src/modules/flights/seat-map';

/** FLT-28 (bonus): the map comes from capacity; only assignments are stored. */
describe('Seat map generation (FLT-28)', () => {
  it('emits exactly `capacity` seats, ten per row and never the letter I', () => {
    const seats = generateSeatNumbers(12);

    expect(seats).toHaveLength(12);
    expect(seats[0]).toBe('1A');
    expect(seats[SEATS_PER_ROW - 1]).toBe('1K');
    expect(seats[SEATS_PER_ROW]).toBe('2A');
    expect(seats[SEATS_PER_ROW + 1]).toBe('2B');
    expect(SEAT_LETTERS).toBe('ABCDEFGHJK');
    expect(seats.some((seat) => seat.endsWith('I'))).toBe(false);
  });

  it('handles a single seat and a partial final row', () => {
    expect(generateSeatNumbers(1)).toEqual(['1A']);
    expect(generateSeatNumbers(SEATS_PER_ROW + 3).slice(-3)).toEqual(['2A', '2B', '2C']);
  });

  it('returns nothing for a capacity that is not a positive whole number', () => {
    expect(generateSeatNumbers(0)).toEqual([]);
    expect(generateSeatNumbers(-4)).toEqual([]);
    expect(generateSeatNumbers(2.5)).toEqual([]);
  });

  it('accepts only row/letter pairs the map can contain', () => {
    expect(isSeatWithinCapacity('1A', 12)).toBe(true);
    expect(isSeatWithinCapacity('2B', 12)).toBe(true);
    expect(isSeatWithinCapacity('2C', 12)).toBe(false);
    expect(isSeatWithinCapacity('3A', 12)).toBe(false);
    expect(isSeatWithinCapacity('0A', 12)).toBe(false);
    expect(isSeatWithinCapacity('1I', 120)).toBe(false);
    expect(isSeatWithinCapacity('1L', 120)).toBe(false);
    expect(isSeatWithinCapacity('1a', 12)).toBe(false);
    expect(isSeatWithinCapacity('A1', 12)).toBe(false);
  });
});

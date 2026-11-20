import { assertGuestsFit, RoomGuestAssignment, totalGuests } from '../../../src/hotel-bookings/guests';
import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';

const room = (overrides: Partial<RoomGuestAssignment> = {}): RoomGuestAssignment => ({
  roomId: 'r1',
  adults: 2,
  childAges: [],
  maxOccupancy: 3,
  ...overrides,
});

function failureOf(fn: () => void): HotelFailure {
  try {
    fn();
  } catch (err) {
    return err as HotelFailure;
  }
  throw new Error('expected a failure');
}

describe('assertGuestsFit', () => {
  it('accepts adults and children up to the maximum occupancy', () => {
    expect(() => assertGuestsFit([room({ adults: 1, childAges: [0, 17] })])).not.toThrow();
  });

  it('rejects a room over its maximum occupancy', () => {
    const failure = failureOf(() => assertGuestsFit([room({ adults: 2, childAges: [5, 7] })]));
    expect(failure.code).toBe('VALIDATION_FAILED');
    expect(failure.details[0].field).toBe('rooms[0]');
  });

  it.each([-1, 18, 2.5])('rejects child age %p', (age) => {
    const failure = failureOf(() => assertGuestsFit([room({ adults: 1, childAges: [age] })]));
    expect(failure.details[0].field).toBe('rooms[0].childAges');
  });

  it('rejects a reservation with no adult in any room', () => {
    const failure = failureOf(() => assertGuestsFit([room({ adults: 0, childAges: [10] })]));
    expect(failure.details[0].field).toBe('rooms');
  });

  it('allows a children-only room when another room has an adult (workbook: per reservation)', () => {
    expect(() =>
      assertGuestsFit([room({ roomId: 'r1', adults: 1 }), room({ roomId: 'r2', adults: 0, childAges: [12, 14] })]),
    ).not.toThrow();
  });

  it('rejects the same room twice as VALIDATION_FAILED on rooms', () => {
    const failure = failureOf(() => assertGuestsFit([room({ roomId: 'r1' }), room({ roomId: 'r1' })]));
    expect(failure.code).toBe('VALIDATION_FAILED');
    expect(failure.details[0]).toEqual({ field: 'rooms', issue: 'must not repeat a room' });
  });

  it('accepts a room exactly at its maximum occupancy', () => {
    expect(() => assertGuestsFit([room({ adults: 1, childAges: [4, 9], maxOccupancy: 3 })])).not.toThrow();
  });

  it('does not reject a room with no guests while another room has an adult (open question)', () => {
    expect(() => assertGuestsFit([room({ roomId: 'r1', adults: 1 }), room({ roomId: 'r2', adults: 0 })])).not.toThrow();
  });

  it('rejects a negative or fractional adult count', () => {
    expect(failureOf(() => assertGuestsFit([room({ adults: -1 })])).details[0].field).toBe('rooms[0].adults');
    expect(failureOf(() => assertGuestsFit([room({ adults: 1.5 })])).details[0].field).toBe('rooms[0].adults');
  });
});

describe('totalGuests', () => {
  it('adds adults and children over every room', () => {
    expect(totalGuests([{ adults: 2, childAges: [3] }, { adults: 1, childAges: [10, 12] }])).toBe(6);
  });
  it('is 0 for no rooms', () => {
    expect(totalGuests([])).toBe(0);
  });
});

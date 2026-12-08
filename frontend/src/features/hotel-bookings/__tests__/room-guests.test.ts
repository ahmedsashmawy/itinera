import { describe, expect, it } from 'vitest';
import {
  buildHoldBody,
  findGuestProblems,
  hasGuestProblems,
  suggestedAdults,
  type AvailableRoom,
  type RoomSelection,
} from '../room-guests';

function room(id: string, maxOccupancy = 2): AvailableRoom {
  return {
    id,
    roomNumber: id.toUpperCase(),
    type: 'double',
    beds: 1,
    maxOccupancy,
    pricePerNightMinor: 10000,
    totalStayPriceMinor: 30000,
  };
}

describe('findGuestProblems (HTL-16)', () => {
  it('accepts rooms within occupancy with one adult overall', () => {
    const selections: RoomSelection[] = [
      { room: room('a'), adults: 1, childAges: [7] },
      { room: room('b'), adults: 0, childAges: [12] },
    ];
    expect(hasGuestProblems(findGuestProblems(selections))).toBe(false);
  });

  it('needs at least one adult across the reservation', () => {
    const problems = findGuestProblems([{ room: room('a'), adults: 0, childAges: [5] }]);
    expect(problems.reservation).toMatch(/adult/);
  });

  it('flags a room over its maximum occupancy', () => {
    const problems = findGuestProblems([{ room: room('a', 2), adults: 2, childAges: [4] }]);
    expect(problems.rooms.a).toMatch(/at most 2/);
  });

  it('flags a child without an age', () => {
    const problems = findGuestProblems([{ room: room('a'), adults: 1, childAges: [null] }]);
    expect(problems.rooms.a).toMatch(/age/);
  });

  it('requires a selection', () => {
    expect(findGuestProblems([]).reservation).toMatch(/at least one room/);
  });
});

describe('buildHoldBody', () => {
  it('sends childAges on every room, empty when there are no children', () => {
    const body = buildHoldBody('hotel-1', '2027-01-10', '2027-01-13', [
      { room: room('a'), adults: 2, childAges: [] },
      { room: room('b'), adults: 1, childAges: [5] },
    ]);
    expect(body).toEqual({
      hotelId: 'hotel-1',
      checkIn: '2027-01-10',
      checkOut: '2027-01-13',
      rooms: [
        { roomId: 'a', adults: 2, childAges: [] },
        { roomId: 'b', adults: 1, childAges: [5] },
      ],
    });
    expect(body.rooms.every((r) => !('children' in r))).toBe(true);
  });
});

describe('suggestedAdults', () => {
  it('fills the first room up to capacity, then at least one per extra room', () => {
    expect(suggestedAdults(room('a', 2), 3, [])).toBe(2);
    expect(suggestedAdults(room('b', 4), 3, [{ room: room('a', 2), adults: 2, childAges: [] }])).toBe(1);
    expect(suggestedAdults(room('c', 2), 2, [{ room: room('a', 2), adults: 2, childAges: [] }])).toBe(1);
  });
});

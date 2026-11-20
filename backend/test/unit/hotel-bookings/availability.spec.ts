import { isOccupied, isRoomOpenForStay } from '../../../src/hotel-bookings/inventory/availability';
import { expandNights } from '../../../src/hotel-bookings/inventory/nights';

describe('isOccupied', () => {
  const now = new Date('2026-11-17T12:00:00Z');

  it('a booked row is occupied', () => {
    expect(isOccupied({ state: 'booked' }, now)).toBe(true);
  });
  it('a held row whose hold is still ahead is occupied', () => {
    expect(isOccupied({ state: 'held', expiresAt: new Date('2026-11-17T12:05:00Z') }, now)).toBe(true);
  });
  it('a held row whose hold has lapsed is free, even before the sweep deletes it', () => {
    expect(isOccupied({ state: 'held', expiresAt: new Date('2026-11-17T11:59:59Z') }, now)).toBe(false);
  });
  it('a hold expiring exactly now is free', () => {
    expect(isOccupied({ state: 'held', expiresAt: now }, now)).toBe(false);
  });
  it('a held row with no expiry is not treated as occupied forever', () => {
    expect(isOccupied({ state: 'held' }, now)).toBe(false);
  });
});

describe('isRoomOpenForStay', () => {
  const stay = expandNights('2026-11-20', '2026-11-24'); // 4 nights: 20, 21, 22, 23
  const open = { isActive: true, availability: [{ from: '2026-11-01', to: '2026-12-01' }], blocked: [] };

  it('a room inside its window on every night is open', () => {
    expect(isRoomOpenForStay(open, stay)).toBe(true);
  });
  it('a deactivated room is never open', () => {
    expect(isRoomOpenForStay({ ...open, isActive: false }, stay)).toBe(false);
  });
  it('a room whose window ends before the last night is not open (free on three of four nights)', () => {
    expect(isRoomOpenForStay({ ...open, availability: [{ from: '2026-11-01', to: '2026-11-23' }] }, stay)).toBe(false);
  });
  it('two adjacent windows cover a stay across their boundary', () => {
    const windows = [
      { from: '2026-11-01', to: '2026-11-22' },
      { from: '2026-11-22', to: '2026-12-01' },
    ];
    expect(isRoomOpenForStay({ ...open, availability: windows }, stay)).toBe(true);
  });
  it('a block on any one night closes the room', () => {
    expect(isRoomOpenForStay({ ...open, blocked: [{ from: '2026-11-22', to: '2026-11-23' }] }, stay)).toBe(false);
  });
  it('a block that starts on check-out does not touch the stay', () => {
    expect(isRoomOpenForStay({ ...open, blocked: [{ from: '2026-11-24', to: '2026-11-26' }] }, stay)).toBe(true);
  });
  it('a room with no window is not open', () => {
    expect(isRoomOpenForStay({ isActive: true, availability: [], blocked: [] }, stay)).toBe(false);
  });
  it('a zero-night stay never matches a room', () => {
    expect(isRoomOpenForStay(open, [])).toBe(false);
  });
});

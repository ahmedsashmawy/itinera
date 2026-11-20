import type { RoomNightState } from '../hotel-booking.constants';
import { DateRange, rangeContainsNight } from './nights';

/**
 * The one definition of "occupied" (`PLAN.md` 8.3, `modules.md` 4).
 *
 * A row occupies its room when it is booked, or held with `expiresAt` still
 * ahead. A lapsed hold is free even if the 30-second sweep has not deleted it
 * yet, so the sweep lag can never hide a room from search or a new hold.
 * `isOccupied` and `occupiedFilter` must stay the same rule: the first is what
 * the specs pin down, the second is what the database runs.
 */
export function isOccupied(row: { state: RoomNightState; expiresAt?: Date | null }, now: Date): boolean {
  if (row.state === 'booked') return true;
  return row.expiresAt != null && row.expiresAt.getTime() > now.getTime();
}

export function occupiedFilter(now: Date): Record<string, unknown> {
  return { $or: [{ state: 'booked' }, { state: 'held', expiresAt: { $gt: now } }] };
}

/** The room fields availability reads (`data-model.md` 11, schema owner P5). */
export interface RoomAvailabilityFields {
  isActive: boolean;
  availability?: DateRange[];
  blocked?: DateRange[];
}

/**
 * Active, inside an availability window and outside every blocked range on
 * **every** night. A room free on three of four nights is not free.
 */
export function isRoomOpenForStay(room: RoomAvailabilityFields, nights: readonly string[]): boolean {
  if (!room.isActive || nights.length === 0) return false;
  return nights.every(
    (night) =>
      (room.availability ?? []).some((window) => rangeContainsNight(window, night)) &&
      !(room.blocked ?? []).some((range) => rangeContainsNight(range, night)),
  );
}

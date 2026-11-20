import { CHILD_MAX_AGE } from './hotel-booking.constants';
import { HotelFailure } from './hotel-failure';

export interface RoomGuestAssignment {
  roomId: string;
  adults: number;
  childAges: readonly number[];
  maxOccupancy: number;
}

/**
 * HTL-16 guest rules. Throws the first violation as VALIDATION_FAILED.
 *
 * "At least one adult" is per reservation, as the workbook words it, not per
 * room; a room may carry only children if another room in the same
 * reservation has an adult. A room with no guests at all is not rejected:
 * whether that is allowed is still an open question for the team.
 *
 * A repeated room is VALIDATION_FAILED, not a code of its own: the canonical
 * list (`api-conventions.md` 6) has no duplicate-room code, and adding one needs P5.
 */
export function assertGuestsFit(rooms: readonly RoomGuestAssignment[]): void {
  if (new Set(rooms.map((room) => room.roomId)).size !== rooms.length) {
    throw HotelFailure.validation('rooms', 'must not repeat a room');
  }

  rooms.forEach((room, i) => {
    if (!Number.isInteger(room.adults) || room.adults < 0) {
      throw HotelFailure.validation(`rooms[${i}].adults`, 'must be a whole number, 0 or more');
    }
    if (room.childAges.some((age) => !Number.isInteger(age) || age < 0 || age > CHILD_MAX_AGE)) {
      throw HotelFailure.validation(`rooms[${i}].childAges`, `must be whole ages from 0 to ${CHILD_MAX_AGE}`);
    }
    if (room.adults + room.childAges.length > room.maxOccupancy) {
      throw HotelFailure.validation(`rooms[${i}]`, `exceeds the room's maximum occupancy of ${room.maxOccupancy}`);
    }
  });

  if (!rooms.some((room) => room.adults >= 1)) {
    throw HotelFailure.validation('rooms', 'must include at least one adult');
  }
}

/** Adults plus children over every room of the reservation. */
export function totalGuests(rooms: ReadonlyArray<Pick<RoomGuestAssignment, 'adults' | 'childAges'>>): number {
  return rooms.reduce((sum, room) => sum + room.adults + room.childAges.length, 0);
}

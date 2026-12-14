import type { components } from '@/lib/api/schema';

export type CreateHotelBookingBody = components['schemas']['CreateHotelBookingDto'];

export const CHILD_MAX_AGE = 17;

/** `GET /api/hotels/:id/rooms/available` row (`AvailableRoomView`, P6.md §3). Keyed by `id`. */
export interface AvailableRoom {
  id: string;
  roomNumber: string;
  type: string;
  beds: number;
  maxOccupancy: number;
  pricePerNightMinor: number;
  totalStayPriceMinor: number;
}

/** One selected room and its guests. A child's age is `null` until the user picks it. */
export interface RoomSelection {
  room: AvailableRoom;
  adults: number;
  childAges: Array<number | null>;
}

export interface GuestProblems {
  /** Message per room id. */
  rooms: Record<string, string>;
  /** Reservation-wide problem, e.g. no room or no adult. */
  reservation: string | null;
}

/**
 * HTL-16 rules, mirrored from the backend's `assertGuestsFit` so the user sees
 * them before the request: every child has an age 0-17, no room is over its
 * maximum occupancy, and the reservation has at least one adult overall.
 */
export function findGuestProblems(selections: readonly RoomSelection[]): GuestProblems {
  const problems: GuestProblems = { rooms: {}, reservation: null };

  for (const { room, adults, childAges } of selections) {
    if (childAges.some((age) => age === null)) {
      problems.rooms[room.id] = 'Choose an age for each child.';
    } else if (childAges.some((age) => age! < 0 || age! > CHILD_MAX_AGE || !Number.isInteger(age))) {
      problems.rooms[room.id] = `Child ages must be from 0 to ${CHILD_MAX_AGE}.`;
    } else if (adults + childAges.length > room.maxOccupancy) {
      problems.rooms[room.id] = `Room ${room.roomNumber} sleeps at most ${room.maxOccupancy}.`;
    } else if (adults + childAges.length === 0) {
      problems.rooms[room.id] = `Add at least one guest to room ${room.roomNumber}, or unselect it.`;
    }
  }

  if (selections.length === 0) {
    problems.reservation = 'Select at least one room.';
  } else if (!selections.some((selection) => selection.adults >= 1)) {
    problems.reservation = 'At least one adult must stay in this reservation.';
  }

  return problems;
}

export function hasGuestProblems(problems: GuestProblems): boolean {
  return problems.reservation !== null || Object.keys(problems.rooms).length > 0;
}

/**
 * `CreateHotelBookingDto` body. `childAges` is sent on every room, empty when
 * there are no children: omitting it fails `400 VALIDATION_FAILED`.
 */
export function buildHoldBody(
  hotelId: string,
  checkIn: string,
  checkOut: string,
  selections: readonly RoomSelection[],
): CreateHotelBookingBody {
  return {
    hotelId,
    checkIn,
    checkOut,
    rooms: selections.map(({ room, adults, childAges }) => ({
      roomId: room.id,
      adults,
      childAges: childAges.filter((age): age is number => age !== null),
    })),
  };
}

/** Adults to suggest for a newly selected room: the guests still unplaced, at least 1, at most the room's capacity. */
export function suggestedAdults(room: AvailableRoom, searchedGuests: number, selections: readonly RoomSelection[]): number {
  const placed = selections.reduce((sum, s) => sum + s.adults + s.childAges.length, 0);
  const remaining = searchedGuests - placed;
  return Math.max(1, Math.min(room.maxOccupancy, remaining));
}

export function guestTotals(selections: readonly RoomSelection[]): { adults: number; children: number } {
  return selections.reduce(
    (sum, s) => ({ adults: sum.adults + s.adults, children: sum.children + s.childAges.length }),
    { adults: 0, children: 0 },
  );
}

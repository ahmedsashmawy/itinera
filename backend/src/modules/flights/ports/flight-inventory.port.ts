import { ClientSession, Types } from 'mongoose';

/**
 * P4 owns the flight inventory arithmetic (docs/design/modules.md 3). P3 only
 * needs two operations and binds them to a local adapter until that lane
 * merges; swapping the provider in FlightsModule is the whole integration.
 */
export const FLIGHT_INVENTORY = Symbol('FLIGHT_INVENTORY');

export interface FlightInventoryPort {
  /** Set a cabin's capacity, preserving sold+held seats or raising CAPACITY_BELOW_BOOKED. */
  changeCapacity(
    flightId: Types.ObjectId,
    cabinId: Types.ObjectId,
    newCapacity: number,
    session: ClientSession,
  ): Promise<void>;

  /** Return whatever the booking still holds to the cabin counters. */
  release(bookingId: Types.ObjectId, session: ClientSession): Promise<void>;

  /** Release any pending flight-change target holds on a confirmed booking. */
  releasePendingChange?(bookingId: Types.ObjectId, session: ClientSession): Promise<boolean>;
}

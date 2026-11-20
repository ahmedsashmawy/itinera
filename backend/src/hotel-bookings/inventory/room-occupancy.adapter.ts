import { Injectable } from '@nestjs/common';
import type { ClientSession, Types } from 'mongoose';

import type { OccupiedNight, RoomOccupancyPort } from '../../modules/hotels/ports/room-occupancy.port';
import { RoomInventoryService } from './room-inventory.service';

/**
 * P5's `ROOM_OCCUPANCY` seam (HTL-02, HTL-05/06, HTL-08), filled by the inventory
 * that owns `room_nights`, so the catalog and the booking lane share one
 * definition of "occupied". It only delegates.
 */
@Injectable()
export class RoomOccupancyAdapter implements RoomOccupancyPort {
  constructor(private readonly inventory: RoomInventoryService) {}

  occupiedNights(
    hotelId: Types.ObjectId,
    from: string,
    to: string,
    session?: ClientSession,
  ): Promise<OccupiedNight[]> {
    return this.inventory.occupiedNights(hotelId, from, to, session ?? null);
  }

  async availableRoomIds(hotelId: Types.ObjectId, from: string, to: string): Promise<string[]> {
    const rooms = await this.inventory.availableRooms(hotelId, from, to, null);
    return rooms.map((room) => String(room._id));
  }
}

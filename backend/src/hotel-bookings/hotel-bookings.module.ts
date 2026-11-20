import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { HOTEL_BOOKING_MODEL, HotelBookingSchema } from './schemas/hotel-booking.schema';
import { REVIEW_MODEL, ReviewSchema } from './schemas/review.schema';
import { ROOM_NIGHT_MODEL, RoomNightSchema } from './schemas/room-night.schema';

/**
 * Lane P6: hotel booking, room inventory and reviews.
 *
 * For now this registers only the lane's own collections, so their indexes
 * (the unique {roomId, date} that enforces the overlap rule, the unique
 * review per booking, the partial unique reference) are built at boot.
 *
 * Every service reads P5's hotels or rooms, so none can be provided until
 * P5's schemas are registered: Nest would fail to resolve them and the whole
 * app would not start.
 * TODO(P5): import HotelsModule (exporting the Hotel and Room models under
 *   HOTEL_MODEL and ROOM_MODEL), then add the providers RoomInventoryService,
 *   HotelBookingService, HotelReservationsService, HotelReviewsService,
 *   HotelSearchService and HotelBookingsScheduler, register
 *   { name: User.name, schema: UserSchema } for display names, import
 *   NotificationsModule for NotificationWriter, and export RoomInventoryService
 *   for HTL-08. TransactionRunner, TimezoneService and JobLeaseService are
 *   global (CommonModule) and need no import.
 * TODO(P7): bind PAYMENTS_PORT to the payments module; HotelBookingService needs it.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HOTEL_BOOKING_MODEL, schema: HotelBookingSchema },
      { name: ROOM_NIGHT_MODEL, schema: RoomNightSchema },
      { name: REVIEW_MODEL, schema: ReviewSchema },
    ]),
  ],
})
export class HotelBookingsModule {}

import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Hotel, HotelSchema, Room, RoomSchema } from '../database/schemas/hotel-catalog.schema';
import { User, UserSchema } from '../database/schemas/user.schema';
import { HotelAccessService } from '../modules/hotels/hotel-access.service';
import { NotificationsModule } from '../modules/notifications/notifications.module';
import { HotelBookingsController } from './booking/hotel-bookings.controller';
import { HotelBookingService } from './booking/hotel-booking.service';
import { HotelReservationsService } from './booking/reservations.service';
import { HotelBookingsScheduler } from './hotel-bookings.scheduler';
import { RoomInventoryService } from './inventory/room-inventory.service';
import { RoomOccupancyAdapter } from './inventory/room-occupancy.adapter';
import { PaymentsUnavailableAdapter } from './payments-unavailable.adapter';
import { PAYMENTS_PORT } from './ports';
import { HotelReviewsController } from './reviews/reviews.controller';
import { HotelReviewsService } from './reviews/reviews.service';
import { HOTEL_BOOKING_MODEL, HotelBookingSchema } from './schemas/hotel-booking.schema';
import { REVIEW_MODEL, ReviewSchema } from './schemas/review.schema';
import { ROOM_NIGHT_MODEL, RoomNightSchema } from './schemas/room-night.schema';
import { HotelSearchController } from './search/hotel-search.controller';
import { HotelSearchService } from './search/hotel-search.service';

/**
 * Lane P6: hotel search, booking, room inventory and reviews.
 *
 * P5's Hotel and Room models (and User, for display names and the moderator
 * binding) are registered here by the same names and schemas instead of
 * importing HotelsModule. P5 is to import this module, bind ROOM_OCCUPANCY to the
 * exported RoomOccupancyAdapter and delete its LocalRoomOccupancyAdapter; importing
 * HotelsModule back would then be a module cycle. Nest reuses the one model per
 * name on the connection. HotelAccessService is P5's class, provided here for the
 * same reason.
 *
 * TransactionRunner, TimezoneService and JobLeaseService come from the global CommonModule.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HOTEL_BOOKING_MODEL, schema: HotelBookingSchema },
      { name: ROOM_NIGHT_MODEL, schema: RoomNightSchema },
      { name: REVIEW_MODEL, schema: ReviewSchema },
      { name: Hotel.name, schema: HotelSchema },
      { name: Room.name, schema: RoomSchema },
      { name: User.name, schema: UserSchema },
    ]),
    NotificationsModule,
  ],
  // HotelSearchController first: its literal `hotels/search` must not reach a `hotels/:id` route.
  controllers: [HotelSearchController, HotelBookingsController, HotelReviewsController],
  providers: [
    RoomInventoryService,
    RoomOccupancyAdapter,
    HotelBookingService,
    HotelReservationsService,
    HotelReviewsService,
    HotelSearchService,
    HotelBookingsScheduler,
    HotelAccessService,
    // TODO(P7): bind PAYMENTS_PORT to the payments module.
    { provide: PAYMENTS_PORT, useClass: PaymentsUnavailableAdapter },
  ],
  // P5 binds ROOM_OCCUPANCY to RoomOccupancyAdapter; P7 calls HotelBookingService.confirmAfterPayment / confirmInSession.
  exports: [RoomOccupancyAdapter, HotelBookingService],
})
export class HotelBookingsModule {}

import { forwardRef, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { HotelBookingsModule } from '../../hotel-bookings/hotel-bookings.module';
import {
  Payment,
  PaymentSchema,
  Refund,
  RefundSchema,
  WebhookEvent,
  WebhookEventSchema,
} from '../../database/schemas/payment.schema';
import { FlightsModule } from '../flights/flights.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { LocalBookingsAdapter } from './adapters/local-bookings.adapter';
import { LocalProviderPoliciesAdapter } from './adapters/local-provider-policies.adapter';
import { LocalStripeAdapter } from './adapters/local-stripe.adapter';
import { StripeAdapter } from './adapters/stripe.adapter';
import { BookingPoliciesController } from './booking-policies.controller';
import { BookingPoliciesService } from './booking-policies.service';
import { PaymentTransitionsService } from './payment-transitions.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { RefundsController } from './refunds.controller';
import { RefundsRetryScheduler } from './refunds.scheduler';
import { RefundsService } from './refunds.service';
import { BOOKINGS } from './ports/bookings.port';
import { PROVIDER_POLICIES } from './ports/provider-policies.port';
import { STRIPE } from './ports/stripe.port';

/**
 * P7's lane. The two ports are the only place these routes touch another lane's
 * data (bookings) or the outside world (Stripe), so P4/P6 can swap the booking
 * binding. The in-memory Stripe stand-in is only for tests or an explicit
 * `ALLOW_LOCAL_STRIPE=true`; elsewhere a keyless machine fails fast through
 * StripeAdapter instead of silently charging nothing.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Payment.name, schema: PaymentSchema },
      { name: Refund.name, schema: RefundSchema },
      { name: WebhookEvent.name, schema: WebhookEventSchema },
    ]),
    NotificationsModule,
    // The webhook confirms the booking and its inventory in one transaction, so
    // the two booking lanes' services are injected into LocalBookingsAdapter.
    // Both lanes import this module for their refund port, hence forwardRef.
    forwardRef(() => FlightsModule),
    forwardRef(() => HotelBookingsModule),
  ],
  controllers: [PaymentsController, BookingPoliciesController, RefundsController],
  providers: [
    PaymentsService,
    PaymentTransitionsService,
    RefundsService,
    RefundsRetryScheduler,
    BookingPoliciesService,
    { provide: BOOKINGS, useClass: LocalBookingsAdapter },
    { provide: PROVIDER_POLICIES, useClass: LocalProviderPoliciesAdapter },
    {
      provide: STRIPE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        // PAY-01: never silently fall back to the fake Stripe in a deployed
        // environment. Tests (NODE_ENV=test) and an explicit opt-in may use it;
        // everyone else gets the real adapter, which throws cleanly when the
        // key is missing instead of accepting payments that never reach Stripe.
        const allowLocal =
          config.get<string>('NODE_ENV') === 'test' ||
          config.get<string>('ALLOW_LOCAL_STRIPE') === 'true';
        if (!config.get<string>('STRIPE_SECRET_KEY') && allowLocal) {
          return new LocalStripeAdapter(config);
        }
        return new StripeAdapter(config);
      },
    },
  ],
  exports: [PaymentsService, RefundsService],
})
export class PaymentsModule {}

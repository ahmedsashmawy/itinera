import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { AppError } from '../../common/errors/app-error';
import { UserRole } from '../../database/schemas/user.schema';
import {
  BookingType,
  Payment,
  PaymentDocument,
  Refund,
  RefundDocument,
  RefundStatus,
} from '../../database/schemas/payment.schema';
import { NotificationWriter } from '../notifications/notification-writer.service';
import { assertPlatformCurrency } from './refund-math';
import { BOOKINGS } from './ports/bookings.port';
import type { BookingsPort } from './ports/bookings.port';
import { STRIPE } from './ports/stripe.port';
import type { StripePort, StripeRefundView } from './ports/stripe.port';

/** The reason string a late payment carries into `refunds.reason` and Stripe metadata. */
export const BOOKING_EXPIRED_REASON = 'booking_expired_before_payment';
export const FLIGHT_CHANGE_EXPIRED_REASON = 'flight_change_expired_before_payment';

/**
 * PAY-03 recovery schedule for refunds whose Stripe call threw: wait this long
 * before retry N+1. The whole schedule (about 8.5 h) stays inside Stripe's
 * 24-hour idempotency-key window, so a retry of a call that actually reached
 * Stripe returns the same refund instead of creating a second one.
 */
export const REFUND_RETRY_DELAYS_MS: readonly number[] = [
  5 * 60_000,
  30 * 60_000,
  2 * 60 * 60_000,
  6 * 60 * 60_000,
];
const REFUND_RETRY_BATCH = 20;
/** Placeholder `stripeRefundId` prefix for a refund Stripe never received. */
const FAILED_ID_PREFIX = 'failed_';

export interface CancellationRefundInput {
  bookingType: BookingType;
  bookingId: string;
  paymentId: string;
  /** The tier's share of the booking total, in minor units. */
  amountMinor: number;
  reason: string;
}

export interface RefundView {
  id: string;
  paymentId: string;
  bookingId: string;
  bookingType: BookingType;
  amountMinor: number;
  currency: string;
  status: RefundStatus;
  reason: string;
  createdAt: Date;
}

export interface IssuedRefund {
  refundId: string;
  stripeRefundId: string;
  amountMinor: number;
  status: RefundStatus;
}

/**
 * PAY-03's refund path. The Stripe call cannot sit inside a Mongo transaction,
 * so every caller runs this after its own transaction commits; P4's and P6's
 * cancellation routes hold the status flip and the inventory release.
 *
 * A tier that yields 0% returns null: no Stripe call and no `refunds` row,
 * because `amountMinor` must be greater than zero (P7.md 7).
 */
@Injectable()
export class RefundsService {
  constructor(
    @InjectModel(Refund.name) private readonly refunds: Model<RefundDocument>,
    @InjectModel(Payment.name) private readonly payments: Model<PaymentDocument>,
    @Inject(BOOKINGS) private readonly bookings: BookingsPort,
    @Inject(STRIPE) private readonly stripe: StripePort,
    private readonly notifications: NotificationWriter,
    private readonly config: ConfigService,
  ) {}

  async refundLatePayment(
    payment: PaymentDocument,
    reason: string = BOOKING_EXPIRED_REASON,
  ): Promise<void> {
    if (payment.status !== 'succeeded') return;

    const existing = await this.refunds.findOne({
      paymentId: payment._id,
      reason,
    });
    if (existing) return;

    await this.issue({
      payment,
      amountMinor: payment.amountMinor,
      reason,
      notify: true,
    });
  }

  /**
   * PAY-03 for P4's and P6's cancellation routes: they know the booking and the
   * tier amount, not the payment row. A booking confirmed before P7 existed (a
   * seed or a fixture) has no successful payment, so it returns null instead of
   * failing the cancellation. One refund per booking and reason, so a retried
   * cancellation cannot refund twice.
   */
  async issueForBookingCancellation(
    input: {
      bookingType: BookingType;
      bookingId: string;
      amountMinor: number;
      reason: string;
    },
    options: { notify?: boolean } = {},
  ): Promise<IssuedRefund | null> {
    if (input.amountMinor <= 0 || !Types.ObjectId.isValid(input.bookingId)) return null;
    const bookingId = new Types.ObjectId(input.bookingId);

    const existing = await this.refunds
      .find({
        bookingType: input.bookingType,
        bookingId,
        reason: input.reason,
      })
      .sort({ createdAt: 1 });
    if (existing.length > 0) return toIssued(existing[0]);

    const slices = await this.allocateRefundSlices(
      input.bookingType,
      bookingId,
      input.amountMinor,
      undefined,
      undefined,
      true,
    );
    if (slices.length === 0) return null;

    const issued: IssuedRefund[] = [];
    for (const slice of slices) {
      issued.push(
        await this.issue({
          payment: slice.payment,
          amountMinor: slice.amountMinor,
          reason: input.reason,
          notify: options.notify ?? true,
        }),
      );
    }
    return {
      ...issued[0],
      amountMinor: issued.reduce((sum, row) => sum + row.amountMinor, 0),
    };
  }

  async latestFailedRefundId(
    bookingType: BookingType,
    bookingId: string,
    reason: string,
  ): Promise<string | null> {
    if (!Types.ObjectId.isValid(bookingId)) return null;
    const failed = await this.refunds
      .findOne({
        bookingType,
        bookingId: new Types.ObjectId(bookingId),
        reason,
        status: 'failed',
      })
      .sort({ createdAt: -1 })
      .select({ _id: 1 });
    return failed ? String(failed._id) : null;
  }

  /** User- or provider-initiated cancellation (PAY-03). */
  async issueForCancellation(input: CancellationRefundInput): Promise<IssuedRefund | null> {
    if (input.amountMinor <= 0) return null;

    const paymentObjectId = Types.ObjectId.isValid(input.paymentId)
      ? new Types.ObjectId(input.paymentId)
      : null;
    const payment = paymentObjectId ? await this.payments.findById(paymentObjectId) : null;
    if (!payment || payment.status !== 'succeeded') {
      throw new AppError('NOT_FOUND', 'No successful payment to refund.');
    }
    if (String(payment.bookingId) !== input.bookingId || payment.bookingType !== input.bookingType) {
      throw new AppError('INTERNAL', 'That payment belongs to a different booking.');
    }

    return this.issue({ payment, amountMinor: input.amountMinor, reason: input.reason, notify: true });
  }

  async get(userId: string, role: UserRole, refundId: string): Promise<RefundView> {
    const id = Types.ObjectId.isValid(refundId) ? new Types.ObjectId(refundId) : null;
    const refund = id ? await this.refunds.findById(id) : null;
    if (!refund) throw new AppError('NOT_FOUND', 'No refund with that id.');

    // A refund has no user of its own; the booking decides who may see it.
    const booking = await this.bookings.find(refund.bookingType, String(refund.bookingId));
    const owns = booking?.userId === userId;
    if (!owns && role !== 'admin') throw new AppError('NOT_FOUND', 'No refund with that id.');

    return toView(refund);
  }

  /** PAY-03: `cancellation.refundStatus` on a booking read by P4 or P6. */
  async statusFor(bookingId: string): Promise<RefundStatus | undefined> {
    if (!Types.ObjectId.isValid(bookingId)) return undefined;
    const refund = await this.refunds
      .findOne({ bookingId: new Types.ObjectId(bookingId) })
      .sort({ createdAt: -1 });
    return refund?.status;
  }

  async statusById(refundId: Types.ObjectId): Promise<RefundStatus | undefined> {
    const refund = await this.refunds.findById(refundId).select({ status: 1 }).lean().exec();
    return refund?.status;
  }

  async statusesForIds(refundIds: Types.ObjectId[]): Promise<Map<string, RefundStatus>> {
    if (refundIds.length === 0) return new Map();
    const rows = await this.refunds
      .find({ _id: { $in: refundIds } })
      .select({ _id: 1, status: 1 })
      .lean()
      .exec();
    return new Map(rows.map((row) => [String(row._id), row.status]));
  }

  /**
   * P7's binding for P6's HTL-21 / P4's FLT-26 cancel: record the refund row inside the
   * caller's transaction, without talking to Stripe. `issueRecorded` sends it
   * once that transaction has committed. A booking paid before P7 has no row,
   * so the cancellation is refused rather than promising money it cannot send.
   */
  async createForCancellation(
    input: {
      bookingType?: 'flight' | 'hotel';
      bookingId: Types.ObjectId;
      paymentId?: Types.ObjectId;
      amountMinor: number;
      reason: string;
    },
    session: ClientSession,
  ): Promise<{ refundId: Types.ObjectId; refundIds: Types.ObjectId[] }> {
    const expectedType = input.bookingType ?? 'hotel';
    const existing = await this.refunds
      .find({ bookingType: expectedType, bookingId: input.bookingId, reason: input.reason })
      .sort({ createdAt: 1 })
      .session(session);
    if (existing.length > 0) {
      return { refundId: existing[0]._id, refundIds: existing.map((row) => row._id) };
    }

    const slices = await this.allocateRefundSlices(
      expectedType,
      input.bookingId,
      input.amountMinor,
      session,
      input.paymentId,
    );
    const docs = slices.map((slice) => {
      const _id = new Types.ObjectId();
      return {
        _id,
        paymentId: slice.payment._id,
        bookingId: input.bookingId,
        bookingType: slice.payment.bookingType,
        amountMinor: slice.amountMinor,
        currency: slice.payment.currency,
        // Unique placeholder until issueRecorded replaces it after commit.
        stripeRefundId: `pending_${_id.toString()}`,
        status: 'pending' as const,
        reason: input.reason,
        createdAt: new Date(),
      };
    });
    await this.refunds.create(docs, { session, ordered: true });
    const ids = docs.map((doc) => doc._id);
    return { refundId: ids[0], refundIds: ids };
  }

  /**
   * FLT-27 negative-delta settlement: allocate `amountMinor` across one or more
   * succeeded payments for this flight booking and record pending refund rows
   * inside the caller's transaction.
   */
  async createForFlightChange(
    input: {
      bookingId: Types.ObjectId;
      amountMinor: number;
      reason: string;
    },
    session: ClientSession,
  ): Promise<{ refundId: Types.ObjectId; refundIds: Types.ObjectId[] }> {
    const existing = await this.refunds
      .find({ bookingType: 'flight', bookingId: input.bookingId, reason: input.reason })
      .sort({ createdAt: 1 })
      .session(session);
    if (existing.length > 0) {
      return { refundId: existing[0]._id, refundIds: existing.map((row) => row._id) };
    }

    const slices = await this.allocateRefundSlices('flight', input.bookingId, input.amountMinor, session);
    const docs = slices.map((slice) => {
      const _id = new Types.ObjectId();
      return {
        _id,
        paymentId: slice.payment._id,
        bookingId: input.bookingId,
        bookingType: 'flight' as const,
        amountMinor: slice.amountMinor,
        currency: slice.payment.currency,
        stripeRefundId: `pending_${_id.toString()}`,
        status: 'pending' as const,
        reason: input.reason,
        createdAt: new Date(),
      };
    });
    await this.refunds.create(docs, { session, ordered: true });
    const ids = docs.map((doc) => doc._id);
    return { refundId: ids[0], refundIds: ids };
  }

  async issueRecordedAll(refundIds: readonly Types.ObjectId[]): Promise<RefundStatus> {
    let lastStatus: RefundStatus = 'refunded';
    for (let i = 0; i < refundIds.length; i++) {
      try {
        lastStatus = await this.issueRecorded(refundIds[i]);
      } catch (error) {
        // PAY-03: a thrown slice must not strand the remaining `pending_` rows.
        // retryFailedRefunds only claims `failed` rows with a `failed_` placeholder,
        // so mark this slice (if issueRecorded threw before its own catch) and every
        // unattempted slice as failed and retryable, then let the caller see the error.
        const nextRetryAt = new Date(Date.now() + REFUND_RETRY_DELAYS_MS[0]);
        for (const remainingId of refundIds.slice(i)) {
          await this.refunds.updateOne(
            { _id: remainingId, status: 'pending' },
            {
              $set: {
                status: 'failed',
                stripeRefundId: `${FAILED_ID_PREFIX}${remainingId.toString()}`,
                retryCount: 0,
                nextRetryAt,
              },
            },
          );
        }
        throw error;
      }
    }
    return lastStatus;
  }

  private async allocateRefundSlices(
    bookingType: BookingType,
    bookingId: Types.ObjectId,
    amountMinor: number,
    session?: ClientSession,
    preferredPaymentId?: Types.ObjectId,
    allowNoPayments = false,
  ): Promise<Array<{ payment: PaymentDocument; amountMinor: number }>> {
    const rawCandidates = await this.payments
      .find({ bookingType, bookingId, status: 'succeeded' })
      .sort({ createdAt: -1 })
      .session(session ?? null);

    if (rawCandidates.length === 0) {
      if (allowNoPayments) return [];
      throw new AppError('NOT_FOUND', 'No successful payment to refund.');
    }

    const candidates = preferredPaymentId
      ? [
          ...rawCandidates.filter((c) => c._id.equals(preferredPaymentId)),
          ...rawCandidates.filter((c) => !c._id.equals(preferredPaymentId)),
        ]
      : rawCandidates;

    const priorRefunds = await this.refunds
      .find({ bookingType, bookingId, status: { $ne: 'failed' } })
      .select({ paymentId: 1, amountMinor: 1 })
      .session(session ?? null);

    const refundedByPayment = new Map<string, number>();
    for (const row of priorRefunds) {
      const key = String(row.paymentId);
      refundedByPayment.set(key, (refundedByPayment.get(key) ?? 0) + row.amountMinor);
    }

    const slices: Array<{ payment: PaymentDocument; amountMinor: number }> = [];
    let remainingToRefund = amountMinor;
    for (const candidate of candidates) {
      if (remainingToRefund <= 0) break;
      const available = candidate.amountMinor - (refundedByPayment.get(String(candidate._id)) ?? 0);
      if (available <= 0) continue;
      assertPlatformCurrency(candidate.currency, this.platformCurrency());
      const slice = Math.min(available, remainingToRefund);
      slices.push({ payment: candidate, amountMinor: slice });
      remainingToRefund -= slice;
    }

    if (remainingToRefund > 0) {
      throw new AppError('NOT_FOUND', 'No successful payment with enough remaining balance to refund.');
    }
    return slices;
  }

  /** The post-commit half of booking cancel: send the recorded refund to Stripe. */
  async issueRecorded(refundId: Types.ObjectId): Promise<RefundStatus> {
    const refund = await this.refunds.findById(refundId);
    if (!refund) throw new AppError('NOT_FOUND', 'No refund with that id.');
    // A retried cancel must not send the same refund twice.
    if (refund.status !== 'pending') return refund.status;

    const payment = await this.payments.findById(refund.paymentId);
    if (!payment) throw new AppError('NOT_FOUND', 'No payment for that refund.');

    try {
      const stripeRefund = await this.stripe.refund({
        paymentIntentId: payment.stripePaymentIntentId,
        amountMinor: refund.amountMinor,
        reason: refund.reason,
      });
      refund.stripeRefundId = stripeRefund.id;
      refund.status = refundStatus(stripeRefund);
      await refund.save();
    } catch (error) {
      refund.stripeRefundId = `${FAILED_ID_PREFIX}${refund._id.toString()}`;
      refund.status = 'failed';
      refund.retryCount = 0;
      refund.nextRetryAt = new Date(Date.now() + REFUND_RETRY_DELAYS_MS[0]);
      await refund.save();
      await this.notifications
        .tryNotify(payment.userId, 'refund_issued', {
          bookingType: refund.bookingType,
          bookingId: String(refund.bookingId),
          amountMinor: refund.amountMinor,
          currency: payment.currency,
          status: 'failed',
        });
      throw error;
    }

    await this.notifications
      .tryNotify(payment.userId, 'refund_issued', {
        bookingType: refund.bookingType,
        bookingId: String(refund.bookingId),
        amountMinor: refund.amountMinor,
        currency: payment.currency,
        status: refund.status,
      });
    return refund.status;
  }

  /**
   * PAY-03 recovery, run by RefundsRetryScheduler: resend refunds whose Stripe
   * call threw (a `failed_` placeholder id, so Stripe holds no refund for them).
   * Each row is claimed by moving `nextRetryAt` forward first, so two sweeps
   * never send the same refund. Success notifies the user; the last failed
   * attempt leaves the row Failed with no further retry. Returns rows settled.
   */
  async retryFailedRefunds(now: Date = new Date()): Promise<number> {
    const due = await this.refunds
      .find({
        status: 'failed',
        stripeRefundId: { $regex: `^${FAILED_ID_PREFIX}` },
        nextRetryAt: { $lte: now },
      })
      .sort({ nextRetryAt: 1 })
      .limit(REFUND_RETRY_BATCH)
      .select({ _id: 1, nextRetryAt: 1 })
      .lean()
      .exec();

    let settled = 0;
    for (const candidate of due) {
      const refund = await this.refunds.findOneAndUpdate(
        { _id: candidate._id, status: 'failed', nextRetryAt: candidate.nextRetryAt },
        { $set: { nextRetryAt: new Date(now.getTime() + REFUND_RETRY_DELAYS_MS[0]) } },
        { new: true },
      );
      if (!refund) continue;

      const payment = await this.payments.findById(refund.paymentId);
      if (!payment) {
        await this.refunds.updateOne({ _id: refund._id }, { $unset: { nextRetryAt: 1 } });
        continue;
      }

      try {
        const stripeRefund = await this.stripe.refund({
          paymentIntentId: payment.stripePaymentIntentId,
          amountMinor: refund.amountMinor,
          reason: refund.reason,
        });
        const status = refundStatus(stripeRefund);
        await this.refunds.updateOne(
          { _id: refund._id },
          {
            $set: { stripeRefundId: stripeRefund.id, status },
            $inc: { retryCount: 1 },
            $unset: { nextRetryAt: 1 },
          },
        );
        settled += 1;
        await this.notifications
          .tryNotify(payment.userId, 'refund_issued', {
            bookingType: refund.bookingType,
            bookingId: String(refund.bookingId),
            amountMinor: refund.amountMinor,
            currency: payment.currency,
            status,
          });
      } catch {
        const attempts = refund.retryCount + 1;
        const delay = REFUND_RETRY_DELAYS_MS[attempts];
        await this.refunds.updateOne(
          { _id: refund._id },
          delay === undefined
            ? { $set: { retryCount: attempts }, $unset: { nextRetryAt: 1 } }
            : { $set: { retryCount: attempts, nextRetryAt: new Date(now.getTime() + delay) } },
        );
      }
    }
    return settled;
  }

  private async issue(input: {
    payment: PaymentDocument;
    amountMinor: number;
    reason: string;
    notify: boolean;
  }): Promise<IssuedRefund> {
    const { payment, amountMinor, reason, notify } = input;

    // PAY-04: a refund settles in the currency the payment was charged in, and
    // that currency is the platform currency by construction.
    assertPlatformCurrency(payment.currency, this.platformCurrency());

    let refund: StripeRefundView;
    let status: RefundStatus;
    try {
      refund = await this.stripe.refund({
        paymentIntentId: payment.stripePaymentIntentId,
        amountMinor,
        reason,
      });
      status = refundStatus(refund);
    } catch (error) {
      const failedId = new Types.ObjectId();
      await this.refunds.create({
        _id: failedId,
        paymentId: payment._id,
        bookingId: payment.bookingId,
        bookingType: payment.bookingType,
        amountMinor,
        currency: payment.currency,
        stripeRefundId: `${FAILED_ID_PREFIX}${failedId.toString()}`,
        status: 'failed',
        reason,
        createdAt: new Date(),
        retryCount: 0,
        nextRetryAt: new Date(Date.now() + REFUND_RETRY_DELAYS_MS[0]),
      });
      if (notify) {
        await this.notifications
          .tryNotify(payment.userId, 'refund_issued', {
            bookingType: payment.bookingType,
            bookingId: String(payment.bookingId),
            amountMinor,
            currency: payment.currency,
            status: 'failed',
          });
      }
      throw error;
    }

    const row = await this.refunds.create({
      paymentId: payment._id,
      bookingId: payment.bookingId,
      bookingType: payment.bookingType,
      amountMinor,
      currency: payment.currency,
      stripeRefundId: refund.id,
      status,
      reason,
      createdAt: new Date(),
    });

    if (notify) {
      await this.notifications
        .tryNotify(payment.userId, 'refund_issued', {
          bookingType: payment.bookingType,
          bookingId: String(payment.bookingId),
          amountMinor,
          currency: payment.currency,
          status,
        });
    }

    return { refundId: String(row._id), stripeRefundId: refund.id, amountMinor, status };
  }

  private platformCurrency(): string {
    return (this.config.get<string>('PLATFORM_CURRENCY') ?? 'USD').toUpperCase();
  }
}

function refundStatus(refund: StripeRefundView): RefundStatus {
  if (refund.status === 'succeeded') return 'refunded';
  if (refund.status === 'failed' || refund.status === 'canceled') return 'failed';
  return 'pending';
}

function toView(refund: RefundDocument): RefundView {
  return {
    id: String(refund._id),
    paymentId: String(refund.paymentId),
    bookingId: String(refund.bookingId),
    bookingType: refund.bookingType,
    amountMinor: refund.amountMinor,
    currency: refund.currency,
    status: refund.status,
    reason: refund.reason,
    createdAt: refund.createdAt,
  };
}

function toIssued(refund: RefundDocument): IssuedRefund {
  return {
    refundId: String(refund._id),
    stripeRefundId: refund.stripeRefundId,
    amountMinor: refund.amountMinor,
    status: refund.status,
  };
}

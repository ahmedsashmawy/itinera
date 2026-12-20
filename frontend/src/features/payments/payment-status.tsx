'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { m, useReducedMotion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { KiboStatus } from '@/components/kibo/status';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/shared/copy-button';
import { Spinner } from '@/components/shared/spinner';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import type { BookingType, CheckoutBooking, PaymentStatus, RefundStatus } from './checkout-types';

export function PaymentMonitor({
  bookingType,
  bookingId,
  paymentId,
  canRetry,
  busy,
  recovered,
  onRetry,
  onDismiss,
}: {
  bookingType: BookingType;
  bookingId: string;
  paymentId: string;
  canRetry: boolean;
  busy: boolean;
  recovered: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [checkingStatus, setCheckingStatus] = useState(false);
  const status = useQuery({
    queryKey: ['checkout-payment', bookingType, bookingId, paymentId],
    queryFn: async ({ signal }) => {
      const payment = await apiFetch<{
        id: string;
        bookingType: BookingType;
        bookingId: string;
        purpose: string;
        status: PaymentStatus;
      }>(`/api/payments/${encodeURIComponent(paymentId)}`, { signal, cache: 'no-store' });
      if (
        payment.id !== paymentId ||
        payment.bookingType !== bookingType ||
        payment.bookingId !== bookingId ||
        payment.purpose !== 'booking'
      ) {
        throw new ApiRequestError({
          statusCode: 404,
          message: 'This payment does not belong to this booking.',
        });
      }
      return payment.status;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchInterval: (query) => {
      if (query.state.error instanceof ApiRequestError && query.state.error.status < 500) return false;
      return query.state.data === 'succeeded' || query.state.data === 'failed' ? false : 1000;
    },
  });
  useEffect(() => {
    if (status.error instanceof ApiRequestError && status.error.status === 401) redirectToLogin();
    if (status.data === 'succeeded') {
      router.replace(
        `/bookings/${bookingType === 'flight' ? 'flights' : 'hotels'}/${encodeURIComponent(bookingId)}`,
      );
    }
  }, [status.data, status.error, bookingId, bookingType, router, redirectToLogin]);

  const paymentStatus = status.data ?? 'pending';
  const statusMessage =
    status.data === 'failed'
      ? 'The payment failed.'
      : status.data === 'succeeded'
        ? 'Payment succeeded. Opening your booking…'
        : 'Waiting for payment confirmation…';

  const handleCheckStatus = async () => {
    setCheckingStatus(true);
    try {
      await status.refetch();
    } finally {
      setCheckingStatus(false);
    }
  };

  if (status.error) {
    const noPayment = status.error instanceof ApiRequestError && status.error.status === 404;
    return (
      <div className="space-y-2">
        <p role="alert">
          {noPayment
            ? 'This payment reference could not be matched to your booking.'
            : 'Could not check payment status. Keep this page open or check again.'}
        </p>
        <Button
          variant="outline"
          disabled={checkingStatus}
          aria-busy={checkingStatus || undefined}
          onClick={noPayment ? onDismiss : () => void handleCheckStatus()}
        >
          {checkingStatus && <Spinner />}
          {noPayment ? 'Return to booking summary' : 'Check payment status'}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p role="status">
        <m.span
          key={paymentStatus}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: shouldReduceMotion ? 0.12 : 0.14,
            ease: [0.23, 1, 0.32, 1],
          }}
        >
          {statusMessage}
        </m.span>
      </p>
      <CopyButton value={paymentId} label="Copy payment reference" size="sm" />
      {canRetry && (status.data === 'failed' || (recovered && status.data === 'pending')) && (
        <Button disabled={busy} aria-busy={busy || undefined} onClick={onRetry}>
          {busy && <Spinner />}
          {status.data === 'failed' ? 'Try another card' : 'Resume card payment'}
        </Button>
      )}
    </div>
  );
}

export function RefundSummary({
  cancellation,
}: {
  cancellation: NonNullable<CheckoutBooking['cancellation']>;
}) {
  const { redirectToLogin } = useAuth();
  const refund = useQuery({
    queryKey: ['checkout-refund', cancellation.refundId],
    queryFn: ({ signal }) =>
      apiFetch<{ status: RefundStatus; amountMinor: number; currency?: string }>(
        `/api/refunds/${encodeURIComponent(cancellation.refundId!)}`,
        { signal, cache: 'no-store' },
      ),
    enabled: Boolean(cancellation.refundId),
    staleTime: 0,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 5000 : false),
  });
  useEffect(() => {
    if (refund.error instanceof ApiRequestError && refund.error.status === 401) redirectToLogin();
  }, [refund.error, redirectToLogin]);
  const status = refund.data?.status ?? cancellation.refundStatus;
  const amount = refund.data?.amountMinor ?? cancellation.refundMinor;
  const currency = refund.data?.currency ?? PLATFORM_CURRENCY;
  const labels = { pending: 'Pending', refunded: 'Refunded', failed: 'Failed' } as const;
  const tones = { pending: 'pending', refunded: 'confirmed', failed: 'danger' } as const;
  return (
    <section aria-label="Refund" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-2xl">Refund</h2>
        {status && <KiboStatus label={labels[status]} tone={tones[status]} />}
      </div>
      {amount !== undefined && <p className="font-mono tabular-nums">{formatMoney(amount, currency)}</p>}
      {cancellation.refundId && !status && !refund.error && <p role="status">Checking refund status…</p>}
      {refund.error && (
        <div>
          <p role="alert">Could not refresh the refund status.</p>
          <Button variant="link" onClick={() => void refund.refetch()}>
            Check again
          </Button>
        </div>
      )}
    </section>
  );
}

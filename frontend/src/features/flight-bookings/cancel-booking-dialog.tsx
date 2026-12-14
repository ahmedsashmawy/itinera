'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleX as XCircleIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { useAuth } from '@/lib/auth/auth-context';
import { refundStatusLabel } from './booking-format';
import type { RefundCalculation } from './my-bookings-types';

function cancellationError(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return 'We could not reach the booking service. Check your connection and try again.';
  }
  if (error.code === 'FLIGHT_DEPARTING') {
    return 'This flight has already departed, so it can no longer be cancelled.';
  }
  if (error.code === 'VERSION_CONFLICT') {
    return 'This booking changed while you were reviewing it. Reload the booking before trying again.';
  }
  return error.message;
}

/**
 * FLT-26 with GEN-03: the first call is always `{ confirm: false }`, which only
 * computes the tier refund. The confirmation dialog shows that exact breakdown,
 * and only its confirm button sends `{ confirm: true }`.
 */
export function CancelBookingDialog({
  bookingId,
  reference,
  totalMinor,
}: {
  bookingId: string;
  reference?: string;
  totalMinor: number;
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<RefundCalculation | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState('');
  const [cancelled, setCancelled] = useState<RefundCalculation | null>(null);

  const handleError = (caught: unknown) => {
    if (caught instanceof ApiRequestError && caught.status === 401) {
      redirectToLogin();
      return;
    }
    setError(cancellationError(caught));
    if (caught instanceof ApiRequestError && caught.code === 'VERSION_CONFLICT') {
      router.refresh();
    }
  };

  const requestPreview = async () => {
    if (isPreviewing) return;
    setIsPreviewing(true);
    setError('');
    try {
      const result = await apiFetch<RefundCalculation>(
        `/api/flight-bookings/${encodeURIComponent(bookingId)}/cancel`,
        { method: 'POST', body: JSON.stringify({ confirm: false }) },
      );
      setPreview(result);
      setOpen(true);
    } catch (caught) {
      handleError(caught);
    } finally {
      setIsPreviewing(false);
    }
  };

  const confirmCancellation = async () => {
    if (isCancelling) return;
    setIsCancelling(true);
    setError('');
    try {
      const result = await apiFetch<RefundCalculation>(
        `/api/flight-bookings/${encodeURIComponent(bookingId)}/cancel`,
        { method: 'POST', body: JSON.stringify({ confirm: true }) },
      );
      setOpen(false);
      setPreview(null);
      setCancelled(result);
      toast.success(
        result.refundMinor > 0
          ? `Booking cancelled. ${formatMoney(result.refundMinor, PLATFORM_CURRENCY)} refund is ${refundStatusLabel(result.refundStatus).toLowerCase()}.`
          : 'Booking cancelled. No refund was due under this fare tier.',
      );
      router.refresh();
    } catch (caught) {
      setOpen(false);
      handleError(caught);
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={isPreviewing || isCancelling || Boolean(cancelled)}
        onClick={requestPreview}
        aria-haspopup="dialog"
      >
        <XCircleIcon data-icon="inline-start" aria-hidden="true" />
        {isPreviewing ? 'Checking refund…' : cancelled ? 'Booking cancelled' : 'Cancel booking'}
      </Button>

      {error && (
        <p
          role="alert"
          className="max-w-sm rounded-md border border-status-danger-border bg-status-danger-bg p-2.5 text-xs leading-relaxed text-status-danger"
        >
          {error}
        </p>
      )}

      {cancelled && (
        <p
          role="status"
          className="max-w-sm rounded-md border border-status-confirmed-border bg-status-confirmed-bg p-2.5 text-xs leading-relaxed text-status-confirmed"
        >
          {cancelled.refundMinor > 0
            ? `${formatMoney(cancelled.refundMinor, PLATFORM_CURRENCY)} refund, ${refundStatusLabel(cancelled.refundStatus)}.`
            : 'Cancelled with no refund under the fare tier.'}
        </p>
      )}

      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!isCancelling) setOpen(next);
        }}
        title="Cancel this flight booking?"
        description={
          preview ? (
            <div className="flex flex-col gap-3">
              <p>
                You are about to cancel{' '}
                <strong className="font-semibold text-foreground">
                  {reference ? `booking ${reference}` : 'this booking'}
                </strong>
                . This cannot be undone, and the seats return to inventory immediately.
              </p>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-border bg-surface-subtle/60 p-3 text-sm">
                <dt className="text-muted-foreground">Refund tier</dt>
                <dd className="text-right font-medium tabular-nums text-foreground">
                  {Math.round(preview.refundPercent)}% · {preview.daysBefore}{' '}
                  {preview.daysBefore === 1 ? 'day' : 'days'} before departure
                </dd>
                <dt className="text-muted-foreground">Refund</dt>
                <dd className="text-right font-mono font-semibold tabular-nums text-status-confirmed">
                  {formatMoney(preview.refundMinor, PLATFORM_CURRENCY)}
                </dd>
                <dt className="text-muted-foreground">Cancellation fee</dt>
                <dd className="text-right font-mono tabular-nums text-foreground">
                  {formatMoney(preview.feeMinor, PLATFORM_CURRENCY)}
                </dd>
                <dt className="text-muted-foreground">Total paid</dt>
                <dd className="text-right font-mono tabular-nums text-foreground">
                  {formatMoney(preview.totalMinor ?? totalMinor, PLATFORM_CURRENCY)}
                </dd>
              </dl>
              <p className="text-xs text-muted-foreground">
                {preview.refundMinor > 0
                  ? 'The refund is issued to the original payment method after you confirm.'
                  : 'No refund is due under this fare tier.'}
              </p>
            </div>
          ) : (
            'Loading the refund breakdown…'
          )
        }
        confirmLabel="Cancel & request refund"
        cancelLabel="Keep booking"
        isPending={isCancelling}
        onConfirm={confirmCancellation}
      />
    </div>
  );
}

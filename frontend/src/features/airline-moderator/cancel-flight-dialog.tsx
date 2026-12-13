'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import type { CancelFlightPreview, CancelFlightResult, OperatorFlight } from './types';

export interface CancelFlightDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  flight: OperatorFlight | null;
  onCancelled: () => void;
}

/**
 * FLT-06: cancellation is always two-step. Opening the dialog previews the
 * refund and hold impact (`confirm: false`), and only the dialog's confirm
 * action performs the cancellation (`confirm: true`).
 */
export function CancelFlightDialog({
  open,
  onOpenChange,
  flight,
  onCancelled,
}: CancelFlightDialogProps) {
  const [preview, setPreview] = React.useState<CancelFlightPreview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const loading = open && Boolean(flight) && !preview && !error;

  React.useEffect(() => {
    if (!open || !flight) return;
    let active = true;

    const loadPreview = async () => {
      try {
        const data = await apiFetch<CancelFlightPreview>(`/api/flights/${flight.id}/cancel`, {
          method: 'POST',
          body: JSON.stringify({ confirm: false }),
        });
        if (active) setPreview(data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'The cancellation impact could not be read.',
          );
        }
      }
    };

    void loadPreview();

    return () => {
      active = false;
    };
  }, [open, flight]);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setPreview(null);
      setError(null);
    }
    onOpenChange(next);
  };

  const handleConfirm = async () => {
    if (!flight || !preview) return;
    setConfirming(true);
    try {
      const result = await apiFetch<CancelFlightResult>(`/api/flights/${flight.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ confirm: true }),
      });
      toast.success(
        `Flight cancelled. ${result.cancelledCount} booking${
          result.cancelledCount === 1 ? '' : 's'
        } refunded and ${result.releasedHolds} hold${result.releasedHolds === 1 ? '' : 's'} released.`,
      );
      handleOpenChange(false);
      onCancelled();    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The flight could not be cancelled.');
    } finally {
      setConfirming(false);
    }
  };

  const description = (() => {
    if (loading) {
      return 'Checking confirmed bookings and pending holds so you can see the refund impact…';
    }
    if (error) {
      return `${error} Nothing has been cancelled.`;
    }
    if (!preview) {
      return 'This flight cannot be cancelled right now.';
    }
    return (
      <div className="flex flex-col gap-3">
        <p>
          {flight?.flightNumber} will become Cancelled and disappear from search. Every confirmed
          booking is cancelled with a 100% refund, and pending seat holds are released.
        </p>
        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-border bg-surface-subtle/40 px-3 py-2">
            <dt className="text-muted-foreground">Confirmed bookings</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums">{preview.confirmedCount}</dd>
          </div>
          <div className="rounded-lg border border-border bg-surface-subtle/40 px-3 py-2">
            <dt className="text-muted-foreground">Pending holds</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums">{preview.holdCount}</dd>
          </div>
          <div className="col-span-2 rounded-lg border border-status-pending-border bg-status-pending-bg px-3 py-2 text-status-pending">
            <dt className="font-medium">Total refund</dt>
            <dd className="font-mono text-sm font-semibold tabular-nums">
              {formatMoney(preview.totalRefundMinor, PLATFORM_CURRENCY)}
            </dd>
          </div>
        </dl>
        {preview.affected.length > 0 ? (
          <ul className="max-h-40 overflow-y-auto rounded-lg border border-border text-xs">
            {preview.affected.slice(0, 20).map((item) => (
              <li
                key={item.bookingId}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5 last:border-b-0"
              >
                <span className="font-mono font-medium text-foreground">{item.reference}</span>
                <span className="text-muted-foreground">
                  {item.action === 'cancel_and_refund'
                    ? `Refund ${formatMoney(item.refundMinor, PLATFORM_CURRENCY)}`
                    : 'Release hold'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            No confirmed bookings or holds will be affected.
          </p>
        )}
      </div>
    );
  })();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={flight ? `Cancel ${flight.flightNumber}?` : 'Cancel this flight?'}
      description={description}
      confirmLabel="Cancel flight & refund"
      cancelLabel="Keep flight"
      isPending={confirming || loading || Boolean(error) || !preview}
      onConfirm={handleConfirm}
    />
  );
}

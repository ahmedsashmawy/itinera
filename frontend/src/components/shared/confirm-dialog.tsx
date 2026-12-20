'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Spinner } from '@/components/shared/spinner';

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'destructive' | 'accent';
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
  /** Require a sustained pointer or keyboard hold before confirming. */
  requireHold?: boolean;
  /** How long the hold must be sustained, in milliseconds. */
  holdDurationMs?: number;
}

type ConfirmActionVariant = 'default' | 'destructive' | 'accent';

/**
 * Confirm action that only fires once a pointer or Space/Enter has been held
 * for `holdDurationMs`. Keying this component on the dialog's open/pending
 * state makes any in-progress hold reset cleanly when either one changes.
 */
function HoldConfirmAction({
  variant,
  disabled,
  confirmLabel,
  holdDurationMs,
  onConfirm,
}: {
  variant: ConfirmActionVariant;
  disabled: boolean;
  confirmLabel: string;
  holdDurationMs: number;
  onConfirm: () => void | Promise<void>;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [holding, setHolding] = React.useState(false);
  const holdTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoldTimer = React.useCallback(() => {
    if (holdTimerRef.current !== null) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const cancelHold = React.useCallback(() => {
    clearHoldTimer();
    setHolding(false);
  }, [clearHoldTimer]);

  const startHold = React.useCallback(() => {
    if (disabled || holdTimerRef.current !== null) return;
    setHolding(true);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      setHolding(false);
      void onConfirm();
    }, holdDurationMs);
  }, [disabled, holdDurationMs, onConfirm]);

  React.useEffect(() => clearHoldTimer, [clearHoldTimer]);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    // Radix closes the dialog on Action click; prevent that here, and never
    // confirm from a plain click while a hold is required.
    event.preventDefault();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (event.key === ' ') event.preventDefault();
    startHold();
  };

  const handleKeyUp = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    cancelHold();
  };

  const fillStyle: React.CSSProperties = shouldReduceMotion
    ? {
        opacity: holding ? 1 : 0,
        transition: `opacity ${holding ? holdDurationMs : 200}ms ${
          holding ? 'linear' : 'var(--ease-out)'
        }`,
      }
    : {
        clipPath: holding ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
        transition: `clip-path ${holding ? holdDurationMs : 200}ms ${
          holding ? 'linear' : 'var(--ease-out)'
        }`,
      };

  return (
    <AlertDialogAction
      variant={variant}
      disabled={disabled}
      className="relative overflow-hidden"
      onClick={handleClick}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={cancelHold}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-white/25"
        style={fillStyle}
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        {disabled && <Spinner />}
        {disabled ? 'Working...' : `Hold ${confirmLabel}`}
      </span>
    </AlertDialogAction>
  );
}

/**
 * GEN-03: Required confirmation gate before delete, cancel, suspend,
 * deactivate, or content moderation mutations.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep it',
  variant = 'destructive',
  isPending = false,
  onConfirm,
  requireHold = false,
  holdDurationMs = 900,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild={typeof description !== 'string'}>
            {typeof description === 'string' ? (
              description
            ) : (
              <div>{description}</div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {cancelLabel}
          </AlertDialogCancel>
          {requireHold ? (
            <HoldConfirmAction
              key={`${open}:${isPending}`}
              variant={variant}
              disabled={isPending}
              confirmLabel={confirmLabel}
              holdDurationMs={holdDurationMs}
              onConfirm={onConfirm}
            />
          ) : (
            <AlertDialogAction
              variant={variant}
              disabled={isPending}
              onClick={(event) => {
                event.preventDefault();
                void onConfirm();
              }}
            >
              {isPending && <Spinner />}
              {isPending ? 'Working...' : confirmLabel}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

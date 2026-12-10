'use client';

import * as React from 'react';
import Link from 'next/link';
import { ClockCountdownIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AnimatedCountdown, AnimatedMoney } from '@/components/shared/motion-primitives';

function secondsUntil(iso: string): number {
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - Date.now()) / 1000));
}

export interface HoldCountdownBannerProps {
  holdExpiresAt: string;
  totalMinor: number;
  currency?: string;
  recoveryHref: string;
  onExpired?: () => void;
  className?: string;
}

/**
 * `FLT-22`: the 10-minute hold, made visible. When the clock reaches zero the
 * banner stops the wizard and offers a route back to the search with its
 * criteria intact, so an expired hold never traps the traveler.
 */
export function HoldCountdownBanner({
  holdExpiresAt,
  totalMinor,
  currency = 'USD',
  recoveryHref,
  onExpired,
  className,
}: HoldCountdownBannerProps) {
  const [remaining, setRemaining] = React.useState(() => secondsUntil(holdExpiresAt));
  const notifiedRef = React.useRef(false);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setRemaining(secondsUntil(holdExpiresAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holdExpiresAt]);

  const expired = remaining <= 0;

  React.useEffect(() => {
    if (expired && !notifiedRef.current) {
      notifiedRef.current = true;
      onExpired?.();
    }
  }, [expired, onExpired]);

  return (
    <section
      aria-live="polite"
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between',
        expired
          ? 'border-status-danger-border bg-status-danger-bg'
          : 'border-status-pending-border bg-status-pending-bg',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        {expired ? (
          <WarningCircleIcon aria-hidden="true" weight="fill" className="mt-0.5 size-5 shrink-0 text-status-danger" />
        ) : (
          <ClockCountdownIcon aria-hidden="true" weight="duotone" className="mt-0.5 size-5 shrink-0 text-status-pending" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {expired ? 'Hold expired' : 'Seats held for you'}
          </p>
          {expired ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              The 10-minute hold ran out and the seats were released. Start a new search to
              try again.
            </p>
          ) : (
            <p className="flex flex-wrap items-baseline gap-1 text-xs leading-relaxed text-muted-foreground">
              Complete passenger details within
              <AnimatedCountdown
                secondsRemaining={remaining}
                className="text-sm font-semibold text-status-pending"
              />
              to keep these seats.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
        <div className="flex flex-col sm:items-end">
          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Fare total
          </span>
          <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
            <AnimatedMoney amountMinor={totalMinor} currency={currency} />
          </span>
        </div>
        {expired && (
          <Button asChild variant="outline" size="sm">
            <Link href={recoveryHref}>Search again</Link>
          </Button>
        )}
      </div>
    </section>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { Timer as ClockCountdownIcon, CircleAlert as WarningCircleIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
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
  currency = PLATFORM_CURRENCY,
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

  // Only announce state changes and thresholds. The visible digits tick every
  // second and must live outside any live region, or screen readers repeat the
  // whole banner 60 times a minute.
  const announcement = expired
    ? 'Hold expired. The seats were released.'
    : remaining <= 60
      ? 'Less than one minute remaining to complete passenger details.'
      : remaining <= 300
        ? '5 minutes remaining to complete passenger details.'
        : '';

  React.useEffect(() => {
    if (expired && !notifiedRef.current) {
      notifiedRef.current = true;
      onExpired?.();
    }
  }, [expired, onExpired]);

  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between',
        expired
          ? 'border-status-danger-border bg-status-danger-bg'
          : 'border-status-pending-border bg-status-pending-bg',
        className,
      )}
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      <div className="flex items-start gap-3">
        {expired ? (
          <WarningCircleIcon aria-hidden="true" fill="currentColor" className="mt-0.5 size-5 shrink-0 text-status-danger" />
        ) : (
          <ClockCountdownIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-pending" />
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
          <span className="text-xs text-muted-foreground">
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

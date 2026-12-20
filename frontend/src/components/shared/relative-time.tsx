'use client';

import * as React from 'react';
import { formatRelativeTime } from '@/lib/format/dates';

export interface RelativeTimeProps {
  /** UTC instant, ISO string. */
  iso: string;
  /** Text shown before mount (SSR + first paint) instead of a guessed clock. */
  fallback?: React.ReactNode;
  /** Usually the absolute timestamp, so hovering gives the exact moment. */
  title?: string;
  className?: string;
  /** Re-render cadence in ms; defaults to one minute. */
  tickMs?: number;
}

/**
 * Relative label ("3 hours ago") for a UTC instant. The first paint renders the
 * caller's fallback so server and client markup agree; after mount it ticks.
 */
export function RelativeTime({
  iso,
  fallback = '…',
  title,
  className,
  tickMs = 60_000,
}: RelativeTimeProps) {
  const [now, setNow] = React.useState<number | null>(null);

  React.useEffect(() => {
    const tick = () => setNow(Date.now());
    // Defer the first read out of the effect body so the fallback paints first.
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, tickMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [tickMs]);

  return (
    <time dateTime={iso} title={title} className={className}>
      {now === null ? fallback : formatRelativeTime(iso, now)}
    </time>
  );
}

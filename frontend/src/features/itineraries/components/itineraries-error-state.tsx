'use client';

import { useEffect } from 'react';
import { RotateCw as ArrowClockwiseIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** GEN-16: route-level recovery state shared by the three owner routes. */
export function ItinerariesErrorState({
  error,
  reset,
  heading,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  heading: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 px-4 py-16 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-status-danger-bg text-destructive">
        <WarningIcon className="size-5" aria-hidden="true" />
      </span>
      <h1 className="font-display text-xl font-semibold text-foreground">{heading}</h1>
      <p className="text-sm text-muted-foreground">
        {error.message || 'The backend did not answer. Try again in a moment.'}
      </p>
      <Button type="button" variant="outline" onClick={reset}>
        <ArrowClockwiseIcon data-icon="inline-start" aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}

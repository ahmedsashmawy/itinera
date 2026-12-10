'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowClockwiseIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function FlightDetailError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error('Flight detail boundary caught:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-foreground">
        This flight could not load
      </h1>
      <Alert variant="destructive">
        <AlertTitle>Something interrupted the request</AlertTitle>
        <AlertDescription>
          {error.message || 'The flight details are temporarily unavailable. Try again.'}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => retry()}>
          <ArrowClockwiseIcon aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/flights">Back to flight search</Link>
        </Button>
      </div>
    </div>
  );
}

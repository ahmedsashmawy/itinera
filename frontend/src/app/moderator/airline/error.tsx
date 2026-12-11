'use client';

import { useEffect } from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function AirlineDeskError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Airline desk failed to render:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-foreground">Airline desk hit a snag</h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" weight="duotone" />
        <AlertTitle>Your airline profile could not load</AlertTitle>
        <AlertDescription>
          The baggage and cancellation policies are still saved. Try again in a moment.
        </AlertDescription>
      </Alert>
      <Button type="button" className="self-start" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

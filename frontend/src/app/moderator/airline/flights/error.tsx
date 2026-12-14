'use client';

import { useEffect } from 'react';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function AirlineFlightsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Airline fleet failed to render:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-foreground">Fleet could not load</h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>Your flights are temporarily unavailable</AlertTitle>
        <AlertDescription>
          The status filter stays in the address bar. Try again, then recheck your schedule.
        </AlertDescription>
      </Alert>
      <Button type="button" className="self-start" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

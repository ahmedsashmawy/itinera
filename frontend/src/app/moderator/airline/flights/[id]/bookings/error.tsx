'use client';

import { useEffect } from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function FlightBookingsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Flight passenger manifest failed to render:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-16 sm:px-6">
      <h1 className="font-display text-2xl font-semibold text-foreground">
        Passenger manifest could not load
      </h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" weight="duotone" />
        <AlertTitle>This flight&apos;s bookings are temporarily unavailable</AlertTitle>
        <AlertDescription>
          No booking data was changed. Try again, or return to your fleet from the breadcrumb.
        </AlertDescription>
      </Alert>
      <Button type="button" className="self-start" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

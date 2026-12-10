'use client';

import { useEffect } from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function HotelReservationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Hotel reservations failed to render:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-20">
      <h1 className="font-display text-2xl font-semibold text-foreground">Reservations hit a snag</h1>
      <Alert variant="destructive">
        <WarningCircleIcon aria-hidden="true" />
        <AlertTitle>The reservation list could not load</AlertTitle>
        <AlertDescription>Your filters are still in the address bar. Try again in a moment.</AlertDescription>
      </Alert>
      <Button type="button" className="self-start" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}

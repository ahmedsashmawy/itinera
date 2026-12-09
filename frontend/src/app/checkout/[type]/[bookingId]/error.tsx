'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function CheckoutError({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5 px-4 py-16">
      <h1 className="font-display text-3xl font-semibold text-foreground">
        Checkout is unavailable
      </h1>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Try loading checkout again. If you already submitted a payment, check your booking for its latest status.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={retry}>Try again</Button>
        <Button asChild variant="outline"><Link href="/bookings">My bookings</Link></Button>
      </div>
    </div>
  );
}

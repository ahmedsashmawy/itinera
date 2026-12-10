'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { BookingTab } from './bookings-params';

/**
 * FLT-25 host: the Flights and Hotels tabs are URL state (`?tab=`), not local
 * state, so a shared or refreshed link opens the same tab and P6's panel can
 * mount without touching this file.
 */
export function BookingsTabs({
  tab,
  flights,
  hotels,
}: {
  tab: BookingTab;
  flights: ReactNode;
  hotels: ReactNode;
}) {
  const router = useRouter();

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        router.push(value === 'hotels' ? '/bookings?tab=hotels' : '/bookings');
      }}
    >
      <TabsList className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto" aria-label="Booking types">
        <TabsTrigger value="flights">Flights</TabsTrigger>
        <TabsTrigger value="hotels">Hotels</TabsTrigger>
      </TabsList>

      <TabsContent value="flights" forceMount className="data-[state=inactive]:hidden">
        {flights}
      </TabsContent>
      <TabsContent value="hotels" forceMount className="data-[state=inactive]:hidden">
        {hotels}
      </TabsContent>
    </Tabs>
  );
}

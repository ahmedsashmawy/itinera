'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SlidingPill } from '@/components/shared/motion-primitives';
import { cn } from '@/lib/utils';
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
  const shouldReduceMotion = useReducedMotion();

  // The static active background is only needed when the animated pill is off,
  // otherwise both would render and the pill would slide over a snapped bg.
  const triggerClassName = cn(
    'relative z-0',
    !shouldReduceMotion && 'data-[state=active]:bg-transparent data-[state=active]:shadow-none',
  );

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        router.push(value === 'hotels' ? '/bookings?tab=hotels' : '/bookings');
      }}
    >
      <TabsList className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto" aria-label="Booking types">
        <TabsTrigger value="flights" className={triggerClassName}>
          {!shouldReduceMotion && tab === 'flights' && <SlidingPill layoutId="bookings-tab-pill" />}
          Flights
        </TabsTrigger>
        <TabsTrigger value="hotels" className={triggerClassName}>
          {!shouldReduceMotion && tab === 'hotels' && <SlidingPill layoutId="bookings-tab-pill" />}
          Hotels
        </TabsTrigger>
      </TabsList>

      {/* No forceMount: the inactive panel stays unmounted, so the hidden
          Hotels tab never fires its own `/api/hotel-bookings` request. */}
      <TabsContent value="flights">{flights}</TabsContent>
      <TabsContent value="hotels">{hotels}</TabsContent>
    </Tabs>
  );
}

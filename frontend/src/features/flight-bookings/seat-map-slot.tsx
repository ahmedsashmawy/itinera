'use client';

import { useRouter } from 'next/navigation';
import { ArmchairIcon } from '@phosphor-icons/react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SeatMapPicker } from '@/features/flights/seat-map-picker';
import type { SeatMapPickerProps } from '@/features/flights/seat-map-picker';

/**
 * FLT-28 client island mounted by the server-rendered booking detail. Keeping
 * `refresh()` here means the detail page stays a Server Component and its
 * passenger table re-renders with the newly assigned seat after each PATCH.
 */
export function SeatMapSlot({
  bookingId,
  segments,
  passengers,
}: Pick<SeatMapPickerProps, 'bookingId' | 'segments' | 'passengers'>) {
  const router = useRouter();

  return (
    <Card>
      <CardHeader className="p-5 pb-2">
        <CardTitle as="h2" className="flex items-center gap-2 text-base">
          <ArmchairIcon aria-hidden="true" weight="duotone" className="size-4.5 text-primary" />
          Seat selection
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 p-5 pt-2">
        <SeatMapPicker
          bookingId={bookingId}
          segments={segments}
          passengers={passengers}
          onAssigned={() => router.refresh()}
        />
      </CardContent>
    </Card>
  );
}

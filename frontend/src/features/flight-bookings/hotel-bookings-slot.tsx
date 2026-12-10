import Link from 'next/link';
import { BedIcon } from '@phosphor-icons/react/dist/ssr';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';

/**
 * TODO(P6): replace this local fallback with P6's `<HotelBookingsTab />`
 * (`@/features/hotel-bookings/hotel-bookings-tab`) once PR #264 merges. The
 * `/bookings` host mounts one component here, so the swap is a single import
 * and the Flights panel needs no change.
 */
export function HotelBookingsTab() {
  return (
    <div className="flex flex-col gap-4">
      <EmptyState
        headingAs="h2"
        title="Hotel bookings are on the way"
        description="Confirmed stays will be listed here with their check-in dates and cancellation terms, next to your flights."
        icon={<BedIcon aria-hidden="true" weight="duotone" className="size-5" />}
      />
      <div className="flex justify-center">
        <Button asChild variant="outline" size="sm">
          <Link href="/hotels">Browse hotels</Link>
        </Button>
      </div>
    </div>
  );
}

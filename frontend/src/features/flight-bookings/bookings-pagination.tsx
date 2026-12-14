'use client';

import { useRouter } from 'next/navigation';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { PageMeta } from '@/lib/api/types';
import { bookingsHref, type BookingTab } from './bookings-params';
import type { BookingGroup } from './my-bookings-types';

/**
 * GEN-05 on `/bookings`: changing page keeps the active tab and group, so the
 * list never silently jumps back to Upcoming.
 */
export function BookingsPagination({
  meta,
  tab,
  group,
}: {
  meta: PageMeta;
  tab: BookingTab;
  group: BookingGroup;
}) {
  const router = useRouter();

  return (
    <PaginationBar
      meta={meta}
      onPageChange={(page) => router.push(bookingsHref({ tab, group, page }))}
    />
  );
}

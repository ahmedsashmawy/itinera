'use client';

import { useRouter } from 'next/navigation';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { PageMeta } from '@/lib/api/types';
import { buildExploreSearchParams, type ExploreFilters } from '../explore-filters';

/** GEN-05: explore pagination keeps every active filter in the URL. */
export function ExplorePagination({
  meta,
  filters,
}: {
  meta: PageMeta;
  filters: ExploreFilters;
}) {
  const router = useRouter();

  return (
    <PaginationBar
      meta={meta}
      onPageChange={(page) => {
        const query = buildExploreSearchParams(filters, page).toString();
        router.push(query ? `/itineraries/explore?${query}` : '/itineraries/explore');
      }}
    />
  );
}

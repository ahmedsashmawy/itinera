'use client';

import { useRouter } from 'next/navigation';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { PageMeta } from '@/lib/api/types';

/** GEN-05: keeps SSR list pagination in the URL so back/forward works. */
export function ItineraryPagination({
  meta,
  basePath,
}: {
  meta: PageMeta;
  basePath: string;
}) {
  const router = useRouter();

  return (
    <PaginationBar
      meta={meta}
      onPageChange={(page) => {
        router.push(page > 1 ? `${basePath}?page=${page}` : basePath);
      }}
    />
  );
}

'use client';

import * as React from 'react';
import { useQueryState } from 'nuqs';
import { PaginationBar } from '@/components/shared/pagination-bar';
import type { PageMeta } from '@/lib/api/types';
import { hotelSearchParsers } from './search-params';

/** GEN-05: moves `?page=` and lets the Server Component page fetch the new slice. */
export function HotelSearchPagination({ meta }: { meta: PageMeta }) {
  const [isPending, startTransition] = React.useTransition();
  const [, setPage] = useQueryState(
    'page',
    hotelSearchParsers.page.withOptions({ shallow: false, history: 'push', scroll: true, startTransition }),
  );

  return (
    <div aria-busy={isPending || undefined} className={isPending ? 'opacity-70 transition-opacity' : undefined}>
      <PaginationBar meta={meta} onPageChange={(next) => void setPage(next <= 1 ? null : next)} />
    </div>
  );
}

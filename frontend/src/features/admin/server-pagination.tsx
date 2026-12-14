import Link from 'next/link';
import { ChevronLeft as CaretLeftIcon, ChevronRight as CaretRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PageMeta } from '@/lib/api/types';

function hrefFor(pathname: string, values: Record<string, string>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set('page', String(page));
  else params.delete('page');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** SSR pagination for the read-only admin tables (10 rows per page). */
export function ServerPagination({
  meta,
  pathname,
  values,
}: {
  meta: PageMeta;
  pathname: string;
  values: Record<string, string>;
}) {
  if (meta.totalPages <= 1) {
    return (
      <p className="text-xs text-muted-foreground tabular-nums">
        {meta.total} record{meta.total === 1 ? '' : 's'} total
      </p>
    );
  }

  const previousHref = hrefFor(pathname, values, meta.page - 1);
  const nextHref = hrefFor(pathname, values, meta.page + 1);

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground tabular-nums">
        Page {meta.page} of {meta.totalPages} · {meta.total} total
      </p>
      <div className="flex items-center gap-2">
        {meta.page <= 1 ? (
          <Button type="button" variant="outline" size="sm" disabled>
            <CaretLeftIcon aria-hidden="true" data-icon="inline-start" />
            Previous
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link href={previousHref}>
              <CaretLeftIcon aria-hidden="true" data-icon="inline-start" />
              Previous
            </Link>
          </Button>
        )}
        {meta.page >= meta.totalPages ? (
          <Button type="button" variant="outline" size="sm" disabled>
            Next
            <CaretRightIcon aria-hidden="true" data-icon="inline-end" />
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link href={nextHref}>
              Next
              <CaretRightIcon aria-hidden="true" data-icon="inline-end" />
            </Link>
          </Button>
        )}
      </div>
    </nav>
  );
}

import Link from 'next/link';
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react/dist/ssr';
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

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        Page {meta.page} of {meta.totalPages} · {meta.total} total
      </p>
      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="outline"
          size="sm"
          aria-disabled={meta.page <= 1}
          className={meta.page <= 1 ? 'pointer-events-none opacity-50' : undefined}
        >
          <Link href={hrefFor(pathname, values, meta.page - 1)}>
            <CaretLeftIcon aria-hidden="true" data-icon="inline-start" />
            Previous
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          size="sm"
          aria-disabled={meta.page >= meta.totalPages}
          className={meta.page >= meta.totalPages ? 'pointer-events-none opacity-50' : undefined}
        >
          <Link href={hrefFor(pathname, values, meta.page + 1)}>
            Next
            <CaretRightIcon aria-hidden="true" data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </nav>
  );
}

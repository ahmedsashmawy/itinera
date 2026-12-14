'use client';

import { ChevronLeft as CaretLeftIcon, ChevronRight as CaretRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PageMeta } from '@/lib/api/types';

export interface PaginationBarProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  className?: string;
}

/**
 * GEN-05: 10-row fixed page size pagination bar matching `{ data, meta }`.
 */
export function PaginationBar({ meta, onPageChange, className }: PaginationBarProps) {
  if (meta.totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-between gap-3 pt-2 ${className ?? ''}`}
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        Page {meta.page} of {meta.totalPages} · {meta.total} total
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <CaretLeftIcon aria-hidden="true" data-icon="inline-start" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <CaretRightIcon aria-hidden="true" data-icon="inline-end" />
        </Button>
      </div>
    </nav>
  );
}

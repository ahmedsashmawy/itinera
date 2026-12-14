'use client';

import * as React from 'react';
import { CopyButton } from '@/components/shared/copy-button';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import type { AuditLogRow } from '@/features/admin/admin-data-types';
import { formatInTimeZone } from '@/lib/format/dates';

/** A read-only inspector for a single audit entry, opened from the audit-log table. */
export function AuditLogDetailSheet({ row }: { row: AuditLogRow }) {
  const metadataJson = React.useMemo(
    () => JSON.stringify(row.metadata ?? {}, null, 2),
    [row.metadata],
  );

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-haspopup="dialog">
          Details
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full max-w-md gap-5 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Audit entry details</SheetTitle>
          <SheetDescription>
            Append-only record of administrative decisions.
          </SheetDescription>
        </SheetHeader>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Action</dt>
          <dd className="capitalize">{row.action.replaceAll('_', ' ')}</dd>
          <dt className="text-muted-foreground">Target type</dt>
          <dd>{row.targetType}</dd>
          <dt className="text-muted-foreground">When</dt>
          <dd className="tabular-nums">
            {formatInTimeZone(row.createdAt, 'UTC', 'datetime')}
          </dd>
        </dl>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Actor ID</span>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-muted/40 px-2 py-1.5 font-mono text-xs">
              {row.actorId}
            </code>
            <CopyButton value={row.actorId} size="sm" ariaLabel="Copy actor ID" />
          </div>
        </div>

        {row.targetId ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Target ID</span>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-muted/40 px-2 py-1.5 font-mono text-xs">
                {row.targetId}
              </code>
              <CopyButton value={row.targetId} size="sm" ariaLabel="Copy target ID" />
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Metadata</span>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
            {metadataJson}
          </pre>
        </div>
      </SheetContent>
    </Sheet>
  );
}

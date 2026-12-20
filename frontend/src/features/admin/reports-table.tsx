'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { EyeOff as EyeSlashIcon, Trash2 as TrashIcon, CircleAlert as WarningCircleIcon } from 'lucide-react';
import { toast } from 'sonner';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { FieldError } from '@/components/shared/field-error';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { Spinner } from '@/components/shared/spinner';
import { FilterSelect } from './filter-controls';
import { apiFetch } from '@/lib/api/client';
import type { PageMeta } from '@/lib/api/types';
import type { ReportDecision, ReportStatus, ReportTargetType, ReportView } from './admin-data-types';
import { revalidateModeratedContent } from './moderation-revalidation';

export interface ReportsTableProps {
  rows: ReportView[];
  meta: PageMeta;
  status: ReportStatus;
  hasFilters?: boolean;
}

interface PendingDecision {
  report: ReportView;
  action: 'hide' | 'delete';
}

interface PendingDirect {
  targetType: ReportTargetType;
  targetId: string;
  action: 'hide' | 'delete';
}

const CONTENT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;
const CONTENT_ID_ERROR = 'Enter a 24-character content ID.';

function displayDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
}

/** GEN-10: resolve reports and moderate content directly, with GEN-03 confirmations. */
export function ReportsTable({ rows, meta, status, hasFilters = false }: ReportsTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [decision, setDecision] = React.useState<PendingDecision | null>(null);
  const [direct, setDirect] = React.useState<PendingDirect | null>(null);
  const [directType, setDirectType] = React.useState<ReportTargetType>('post');
  const [directId, setDirectId] = React.useState('');
  const [directIdError, setDirectIdError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);
  const [pendingDismissId, setPendingDismissId] = React.useState<string | null>(null);

  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const runDecision = React.useCallback(async (
    report: ReportView,
    action: ReportDecision,
  ) => {
    setIsPending(true);
    if (action === 'dismiss') {
      setPendingDismissId(report._id);
    }
    try {
      await apiFetch(`/api/admin/reports/${encodeURIComponent(report._id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      if (action !== 'dismiss') {
        await revalidateModeratedContent(report.targetType).catch(() => false);
      }
      toast.success(
        action === 'dismiss'
          ? 'Report dismissed. The content remains visible.'
          : action === 'hide'
            ? 'Content hidden. Only its author and admins can see it.'
            : 'Content deleted.',
      );
      setDecision(null);
      router.refresh();
    } catch (error) {
      setDecision(null);
      // Every failed decision is visible — including a one-click Dismiss.
      toast.error(error instanceof Error ? error.message : 'Could not resolve this report.');
    } finally {
      setPendingDismissId(null);
      setIsPending(false);
    }
  }, [router]);

  const runDirect = async (target: PendingDirect) => {
    setIsPending(true);
    try {
      const path = `/api/admin/content/${target.targetType}/${encodeURIComponent(target.targetId)}`;
      await apiFetch(target.action === 'hide' ? `${path}/hide` : path, {
        method: target.action === 'hide' ? 'PATCH' : 'DELETE',
      });
      await revalidateModeratedContent(target.targetType).catch(() => false);
      toast.success(target.action === 'hide' ? 'Content hidden.' : 'Content deleted.');
      setDirect(null);
      setDirectId('');
      router.refresh();
    } catch (error) {
      setDirect(null);
      toast.error(error instanceof Error ? error.message : 'Could not moderate this content.');
    } finally {
      setIsPending(false);
    }
  };

  const columns = React.useMemo<ColumnDef<ReportView>[]>(
    () => [
      {
        accessorKey: 'reporter',
        header: 'Reporter',
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate font-medium">{row.original.reporter.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {row.original.reporter.email}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'targetType',
        header: 'Reported content',
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm capitalize">{row.original.targetType}</span>
            <span className="truncate text-xs text-muted-foreground">
              {row.original.target.preview ?? (row.original.target.exists ? 'No preview' : 'Content removed')}
            </span>
            {row.original.targetType === 'itinerary' && row.original.target.exists ? (
              <Link
                href={`/admin/reports/itinerary/${encodeURIComponent(row.original.target._id)}`}
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                View itinerary
              </Link>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'reason',
        header: 'Reason',
        cell: ({ row }) => (
          <span className="line-clamp-2 text-xs text-muted-foreground">{row.original.reason}</span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Reported',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs tabular-nums">
            {displayDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Decision',
        cell: ({ row }) => {
          const report = row.original;
          if (report.status !== 'open') {
            return <span className="text-xs capitalize text-muted-foreground">{report.status}</span>;
          }
          const dismissing = pendingDismissId === report._id;
          return (
            <div className="flex min-w-44 flex-wrap items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                aria-busy={dismissing || undefined}
                onClick={() => void runDecision(report, 'dismiss')}
              >
                {dismissing && <Spinner />}
                Dismiss
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => setDecision({ report, action: 'hide' })}
              >
                <EyeSlashIcon aria-hidden="true" data-icon="inline-start" />
                Hide
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => setDecision({ report, action: 'delete' })}
              >
                <TrashIcon aria-hidden="true" data-icon="inline-start" />
                Delete
              </Button>
            </div>
          );
        },
      },
    ],
    [isPending, pendingDismissId, runDecision],
  );

  return (
    <>
      {rows.length === 0 && hasFilters ? (
        <EmptyState
          title={status === 'open' ? 'No open reports' : `No ${status} reports`}
          description="No report matches these filters. Clear them to see more reports."
          actionLabel="Clear filters"
          actionHref="/admin/reports"
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <KiboDataTable
            sortable={false}
            columns={columns}
            data={rows}
            emptyTitle={status === 'open' ? 'No open reports' : `No ${status} reports`}
            emptyDescription="Reports move between tabs as they are resolved."
          />
        </div>
      )}
      <PaginationBar meta={meta} onPageChange={goToPage} />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          const targetId = directId.trim();
          if (!CONTENT_ID_PATTERN.test(targetId)) {
            setDirectIdError(CONTENT_ID_ERROR);
            return;
          }
          setDirectIdError(null);
          setDirect({ targetType: directType, targetId, action: 'delete' });
        }}
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle/50 p-4 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-48">
          <Label htmlFor="direct-content-type">Content type</Label>
          <FilterSelect
            id="direct-content-type"
            value={directType}
            onValueChange={(next) => setDirectType(next as ReportTargetType)}
            options={[
              { value: 'post', label: 'Post' },
              { value: 'comment', label: 'Comment' },
              { value: 'review', label: 'Review' },
              { value: 'itinerary', label: 'Itinerary' },
            ]}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-80">
          <Label htmlFor="direct-content-id">Content ID</Label>
          <Input
            id="direct-content-id"
            value={directId}
            onChange={(event) => {
              setDirectId(event.target.value);
              setDirectIdError(null);
            }}
            placeholder="24-character content ID"
            className="font-mono text-xs"
            aria-invalid={directIdError ? true : undefined}
            aria-describedby={directIdError ? 'direct-content-id-error' : undefined}
          />
          <FieldError id="direct-content-id-error" message={directIdError} />
        </div>
        <Button type="submit" variant="outline" disabled={isPending}>
          <TrashIcon aria-hidden="true" data-icon="inline-start" />
          Delete content directly
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => {
            const targetId = directId.trim();
            if (!CONTENT_ID_PATTERN.test(targetId)) {
              setDirectIdError(CONTENT_ID_ERROR);
              return;
            }
            setDirectIdError(null);
            setDirect({ targetType: directType, targetId, action: 'hide' });
          }}
        >
          <EyeSlashIcon aria-hidden="true" data-icon="inline-start" />
          Hide content directly
        </Button>
        <p className="w-full text-xs text-muted-foreground">
          Direct moderation is separate from a report and is recorded in the audit log.
        </p>
      </form>

      <ConfirmDialog
        open={decision !== null}
        onOpenChange={(open) => {
          if (!open) setDecision(null);
        }}
        title={
          decision?.action === 'delete' ? 'Delete this content?' : 'Hide this content?'
        }
        description={
          <span className="flex flex-col gap-2">
            <span>
              {decision?.action === 'delete'
                ? 'The content is permanently removed. This cannot be undone.'
                : 'Hidden content stays visible to its author and administrators only.'}
            </span>
            <span className="inline-flex items-center gap-1.5 text-status-danger">
              <WarningCircleIcon aria-hidden="true" className="size-4 shrink-0" />
              The report will be marked {decision?.action === 'delete' ? 'deleted' : 'hidden'}.
            </span>
          </span>
        }
        confirmLabel={decision?.action === 'delete' ? 'Delete content' : 'Hide content'}
        cancelLabel="Cancel"
        isPending={isPending}
        onConfirm={() => {
          if (decision) void runDecision(decision.report, decision.action);
        }}
      />

      <ConfirmDialog
        open={direct !== null}
        onOpenChange={(open) => {
          if (!open) setDirect(null);
        }}
        title={direct?.action === 'delete' ? 'Delete content directly?' : 'Hide content directly?'}
        description={
          direct?.action === 'delete'
            ? 'The selected content is permanently removed. This cannot be undone.'
            : 'The selected content will be visible only to its author and administrators.'
        }
        confirmLabel={direct?.action === 'delete' ? 'Delete content' : 'Hide content'}
        cancelLabel="Cancel"
        isPending={isPending}
        onConfirm={() => {
          if (direct) void runDirect(direct);
        }}
      />
    </>
  );
}

'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CirclePause as PauseCircleIcon,
  CirclePlay as PlayCircleIcon,
  Shield as ShieldIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PageMeta } from '@/lib/api/types';
import { accountStatusLabel, providerTypeLabel, roleLabel } from '@/lib/format/labels';
import { AdminFilterToolbar } from './admin-filter-toolbar';
import { ResetUserPasswordButton } from './reset-user-password-button';
import type { AccountView } from './types';

export interface AccountsTableProps {
  rows: AccountView[];
  meta: PageMeta;
  filters: {
    search: string;
    role?: 'user' | 'moderator' | 'admin';
    status?: 'active' | 'suspended' | 'deactivated';
  };
}

interface PendingAction {
  account: AccountView;
  action: 'suspend' | 'reactivate';
}

const FILTER_FIELDS = [
  { key: 'search', label: 'Name or email', type: 'text' as const, placeholder: 'Search accounts…' },
  {
    key: 'role',
    label: 'Role',
    type: 'select' as const,
    options: [
      { value: 'user', label: 'Traveler' },
      { value: 'moderator', label: 'Moderator' },
      { value: 'admin', label: 'Administrator' },
    ],
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select' as const,
    options: [
      { value: 'active', label: 'Active' },
      { value: 'suspended', label: 'Suspended' },
      { value: 'deactivated', label: 'Deactivated' },
    ],
  },
];

function formatRegisteredAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed);
}

/** ACC-14/15/16 + ACC-07a: account list with confirm-gated suspend/reactivate. */
export function AccountsTable({ rows, meta, filters }: AccountsTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [target, setTarget] = React.useState<PendingAction | null>(null);
  const [batchAction, setBatchAction] = React.useState<'suspend' | 'reactivate' | null>(null);
  const [selected, setSelected] = React.useState<ReadonlySet<string>>(() => new Set());
  const [isPending, setIsPending] = React.useState(false);

  // Only ids present in the current result set count: a filter or page change
  // must never act on a selection the administrator can no longer see.
  const visibleSelected = React.useMemo(
    () => new Set(rows.filter((row) => selected.has(row._id)).map((row) => row._id)),
    [rows, selected],
  );

  const batchIds = (action: 'suspend' | 'reactivate') =>
    rows
      .filter(
        (row) =>
          visibleSelected.has(row._id) &&
          row.role !== 'admin' &&
          (action === 'suspend' ? row.status === 'active' : row.status === 'suspended'),
      )
      .map((row) => row._id);

  const confirmBatch = async () => {
    if (!batchAction) return;
    const ids = batchIds(batchAction);
    setBatchAction(null);
    if (ids.length === 0) {
      toast.error('No selected accounts can be changed that way.');
      return;
    }
    setIsPending(true);
    try {
      const results = await Promise.allSettled(
        ids.map((id) =>
          apiFetch(`/api/admin/accounts/${encodeURIComponent(id)}/${batchAction}`, {
            method: 'PATCH',
          }),
        ),
      );
      const failedIds = ids.filter((_, index) => results[index]?.status === 'rejected');
      if (failedIds.length === 0) {
        toast.success(`${ids.length} account${ids.length === 1 ? '' : 's'} updated.`);
        setSelected(new Set());
      } else {
        toast.error(
          `${ids.length - failedIds.length} of ${ids.length} accounts updated; ${failedIds.length} remain selected for retry.`,
        );
        // Keep the failures selected so the administrator can retry them.
        setSelected(new Set(failedIds));
      }
      router.refresh();
    } finally {
      setIsPending(false);
    }
  };

  const goToPage = (page: number) => {
    setSelected(new Set());
    const params = new URLSearchParams(searchParams.toString());
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const clearFilters = () => {
    setSelected(new Set());
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ['search', 'role', 'status', 'page']) params.delete(key);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const hasFilters = Boolean(filters.search || filters.role || filters.status);

  const confirmAction = async () => {
    if (!target) return;
    setIsPending(true);
    try {
      await apiFetch(
        `/api/admin/accounts/${encodeURIComponent(target.account._id)}/${target.action}`,
        { method: 'PATCH' },
      );
      toast.success(
        target.action === 'suspend'
          ? `${target.account.name} is suspended.`
          : `${target.account.name} is active again.`,
      );
      setTarget(null);
      router.refresh();
    } catch (error) {
      setTarget(null);
      if (error instanceof ApiRequestError && error.code === 'VERSION_CONFLICT') {
        toast.error('This account changed since you opened it. Refresh and try again.');
      } else if (error instanceof ApiRequestError && error.status === 403) {
        toast.error(error.message || 'Administrator accounts cannot be changed this way.');
      } else {
        toast.error(
          error instanceof Error ? error.message : 'Could not update this account. Try again.',
        );
      }
    } finally {
      setIsPending(false);
    }
  };

  const columns = React.useMemo<ColumnDef<AccountView>[]>(
    () => [
      {
        id: 'select',
        header: () => (
          <Checkbox
            aria-label="Select all accounts on this page"
            checked={
              rows.some((row) => row.role !== 'admin') &&
              rows.filter((row) => row.role !== 'admin').every((row) => visibleSelected.has(row._id))
            }
            onCheckedChange={(checked) =>
              setSelected(
                checked
                  ? new Set(rows.filter((row) => row.role !== 'admin').map((row) => row._id))
                  : new Set(),
              )
            }
          />
        ),
        cell: ({ row }) =>
          row.original.role === 'admin' ? null : (
            <Checkbox
              aria-label={`Select ${row.original.name}`}
              checked={visibleSelected.has(row.original._id)}
              onCheckedChange={(checked) =>
                setSelected((current) => {
                  const next = new Set(current);
                  if (checked) next.add(row.original._id);
                  else next.delete(row.original._id);
                  return next;
                })
              }
            />
          ),
      },
      {
        accessorKey: 'name',
        header: 'Account',
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate font-medium text-foreground">{row.original.name}</span>
            <span className="truncate text-xs text-muted-foreground">{row.original.email}</span>
          </div>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Role',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">{roleLabel(row.original.role)}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">
            {accountStatusLabel(row.original.status)}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Registered',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
            {formatRegisteredAt(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'binding',
        header: 'Provider',
        cell: ({ row }) =>
          row.original.providerType ? (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {providerTypeLabel(row.original.providerType)}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const account = row.original;
          const isAdmin = account.role === 'admin';
          return (
            <div className="flex min-w-40 flex-wrap items-center justify-end gap-1.5">
              <ResetUserPasswordButton
                userId={account._id}
                userName={account.name}
                disabled={isPending || isAdmin || account.status === 'deactivated'}
                disabledReason={
                  isAdmin
                    ? 'Administrator passwords cannot be reset here.'
                    : account.status === 'deactivated'
                      ? 'A deactivated account cannot have its password reset.'
                      : undefined
                }
              />
              {isAdmin ? (
                <span
                  className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground"
                  title="Administrator accounts cannot be suspended"
                >
                  <ShieldIcon aria-hidden="true" className="size-3.5" />
                  <span>Protected</span>
                  <span className="text-[11px] text-muted-foreground">
                    admins can&apos;t be suspended
                  </span>
                </span>
              ) : account.status === 'suspended' ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setTarget({ account, action: 'reactivate' })}
                >
                  <PlayCircleIcon aria-hidden="true" data-icon="inline-start" />
                  Reactivate
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending || account.status === 'deactivated'}
                    aria-describedby={
                      account.status === 'deactivated'
                        ? `suspend-reason-${account._id}`
                        : undefined
                    }
                    title={
                      account.status === 'deactivated'
                        ? 'A deactivated account cannot be suspended again'
                        : undefined
                    }
                    onClick={() => setTarget({ account, action: 'suspend' })}
                  >
                    <PauseCircleIcon aria-hidden="true" data-icon="inline-start" />
                    Suspend
                  </Button>
                  {account.status === 'deactivated' ? (
                    <span id={`suspend-reason-${account._id}`} className="sr-only">
                      A deactivated account cannot be suspended again.
                    </span>
                  ) : null}
                </>
              )}
            </div>
          );
        },
      },
    ],
    [isPending, rows, visibleSelected],
  );

  const suspendableCount = batchIds('suspend').length;
  const reactivatableCount = batchIds('reactivate').length;

  return (
    <>
      <AdminFilterToolbar fields={FILTER_FIELDS} />
      <p className="text-xs text-muted-foreground tabular-nums">
        Showing {rows.length} of {meta.total} accounts
        {filters.search || filters.role || filters.status ? ' (filtered)' : ''}
      </p>
      {visibleSelected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2">
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {visibleSelected.size} selected
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending || suspendableCount === 0}
            aria-describedby={
              suspendableCount === 0 ? 'batch-suspend-reason' : undefined
            }
            title={suspendableCount === 0 ? 'Only active accounts can be suspended' : undefined}
            onClick={() => setBatchAction('suspend')}
          >
            Suspend selected ({suspendableCount})
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isPending || reactivatableCount === 0}
            aria-describedby={
              reactivatableCount === 0 ? 'batch-reactivate-reason' : undefined
            }
            title={reactivatableCount === 0 ? 'Only suspended accounts can be reactivated' : undefined}
            onClick={() => setBatchAction('reactivate')}
          >
            Reactivate selected ({reactivatableCount})
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
          <span id="batch-suspend-reason" className="sr-only">
            Only active accounts can be suspended.
          </span>
          <span id="batch-reactivate-reason" className="sr-only">
            Only suspended accounts can be reactivated.
          </span>
          {suspendableCount + reactivatableCount < visibleSelected.size && (
            <p className="basis-full text-xs text-muted-foreground">
              Only active accounts can be suspended and only suspended accounts can be
              reactivated; administrators cannot be changed this way.
            </p>
          )}
        </div>
      )}
      {rows.length === 0 && hasFilters ? (
        <EmptyState
          title="No accounts found"
          description="No account matches these filters. Clear them to see everyone."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <KiboDataTable
            sortable={false}
            columns={columns}
            data={rows}
            emptyTitle="No accounts found"
            emptyDescription="Try a different name, role or status to find an account."
          />
        </div>
      )}
      <PaginationBar meta={meta} onPageChange={goToPage} />

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title={
          target?.action === 'suspend'
            ? `Suspend ${target.account.name}?`
            : `Reactivate ${target?.account.name ?? 'account'}?`
        }
        description={
          target?.action === 'suspend'
            ? 'They will be signed out and unable to log in. Their bookings and visible content are unaffected.'
            : 'They will be able to sign in again and any login lockout will be cleared.'
        }
        confirmLabel={target?.action === 'suspend' ? 'Suspend account' : 'Reactivate account'}
        cancelLabel="Cancel"
        variant={target?.action === 'suspend' ? 'destructive' : 'default'}
        isPending={isPending}
        onConfirm={confirmAction}
      />

      {batchAction !== null && (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (!open) setBatchAction(null);
        }}
        title={batchAction === 'suspend' ? 'Suspend selected accounts?' : 'Reactivate selected accounts?'}
        description={
          batchAction === 'suspend'
            ? 'Selected active accounts will be signed out and unable to log in. Their bookings and visible content are unaffected.'
            : 'Selected suspended accounts will be able to sign in again.'
        }
        confirmLabel={batchAction === 'suspend' ? 'Suspend selected' : 'Reactivate selected'}
        cancelLabel="Cancel"
        variant={batchAction === 'suspend' ? 'destructive' : 'default'}
        isPending={isPending}
        onConfirm={confirmBatch}
      />
      )}
    </>
  );
}

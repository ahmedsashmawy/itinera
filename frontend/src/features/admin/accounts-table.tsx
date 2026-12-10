'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { PauseCircleIcon, PlayCircleIcon, ShieldIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PageMeta } from '@/lib/api/types';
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
  const [isPending, setIsPending] = React.useState(false);

  const goToPage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (page === 1) params.delete('page');
    else params.set('page', String(page));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const clearFilters = () => {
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
        cell: ({ row }) => <span className="whitespace-nowrap text-sm">{row.original.role}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm capitalize">{row.original.status}</span>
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
              {row.original.providerType}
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
              />
              {isAdmin ? (
                <span
                  className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground"
                  title="Administrator accounts cannot be suspended"
                >
                  <ShieldIcon aria-hidden="true" className="size-3.5" />
                  Protected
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending || account.status === 'deactivated'}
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
              )}
            </div>
          );
        },
      },
    ],
    [isPending],
  );

  return (
    <>
      <AdminFilterToolbar fields={FILTER_FIELDS} />
      <p className="text-xs text-muted-foreground tabular-nums">
        Showing {rows.length} of {meta.total} accounts
        {filters.search || filters.role || filters.status ? ' (filtered)' : ''}
      </p>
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
    </>
  );
}

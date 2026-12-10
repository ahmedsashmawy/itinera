'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { BuildingsIcon, PowerIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type PageMeta } from '@/lib/api/types';
import { AdminFilterToolbar } from './admin-filter-toolbar';
import type { ProviderListItem } from './types';

export interface ProvidersTableProps {
  rows: ProviderListItem[];
  meta: PageMeta;
}

interface PendingAction {
  provider: ProviderListItem;
  action: 'deactivate' | 'reactivate';
}

const FILTER_FIELDS = [
  { key: 'q', label: 'Name or code', type: 'text' as const, placeholder: 'Search providers…' },
  {
    key: 'type',
    label: 'Type',
    type: 'select' as const,
    options: [
      { value: 'airline', label: 'Airline' },
      { value: 'hotel', label: 'Hotel' },
    ],
  },
  {
    key: 'isActive',
    label: 'Availability',
    type: 'select' as const,
    options: [
      { value: 'true', label: 'Active' },
      { value: 'false', label: 'Deactivated' },
    ],
  },
];

/** ACC-15: provider status management with GEN-03 confirmation. */
export function ProvidersTable({ rows, meta }: ProvidersTableProps) {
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
    for (const key of ['q', 'type', 'isActive', 'page']) params.delete(key);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const hasFilters = ['q', 'type', 'isActive'].some((key) => searchParams.has(key));

  const confirmAction = async () => {
    if (!target) return;
    setIsPending(true);
    try {
      await apiFetch(
        `/api/admin/providers/${target.provider.type}/${encodeURIComponent(target.provider.id)}/${target.action}`,
        { method: 'PATCH' },
      );
      toast.success(
        target.action === 'deactivate'
          ? `${target.provider.name} is deactivated and hidden from search.`
          : `${target.provider.name} is active again.`,
      );
      setTarget(null);
      router.refresh();
    } catch (error) {
      setTarget(null);
      if (error instanceof ApiRequestError && error.code === 'VERSION_CONFLICT') {
        toast.error('This provider changed since you opened it. Refresh and try again.');
      } else {
        toast.error(
          error instanceof Error ? error.message : 'Could not update this provider. Try again.',
        );
      }
    } finally {
      setIsPending(false);
    }
  };

  const columns = React.useMemo<ColumnDef<ProviderListItem>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Provider',
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate font-medium text-foreground">{row.original.name}</span>
            {row.original.code ? (
              <span className="font-mono text-xs text-muted-foreground">{row.original.code}</span>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => <span className="whitespace-nowrap text-sm capitalize">{row.original.type}</span>,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? (
            <span className="whitespace-nowrap text-sm text-status-confirmed">Active</span>
          ) : (
            <span className="whitespace-nowrap text-sm text-status-danger">Deactivated</span>
          ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const provider = row.original;
          return provider.isActive ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setTarget({ provider, action: 'deactivate' })}
            >
              <PowerIcon aria-hidden="true" data-icon="inline-start" />
              Deactivate
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setTarget({ provider, action: 'reactivate' })}
            >
              <PowerIcon aria-hidden="true" data-icon="inline-start" />
              Reactivate
            </Button>
          );
        },
      },
    ],
    [isPending],
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground tabular-nums">
          {rows.length} of {meta.total} providers shown
        </p>
        <div className="flex flex-wrap gap-2">
          {/* TODO(P3): replace with <CreateAirlineDialog onCreated={router.refresh} /> once merged. */}
          <Button type="button" variant="outline" size="sm" disabled title="Airline creation arrives with the P3 moderator lane">
            <BuildingsIcon aria-hidden="true" data-icon="inline-start" />
            Add airline (P3)
          </Button>
          {/* TODO(P5): replace with <CreateHotelDialog onCreated={router.refresh} /> once merged. */}
          <Button type="button" variant="outline" size="sm" disabled title="Hotel creation arrives with the P5 moderator lane">
            <BuildingsIcon aria-hidden="true" data-icon="inline-start" />
            Add hotel (P5)
          </Button>
        </div>
      </div>

      <AdminFilterToolbar fields={FILTER_FIELDS} />
      {rows.length === 0 && hasFilters ? (
        <EmptyState
          title="No providers found"
          description="No provider matches these filters. Clear them to see everyone."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
          <KiboDataTable
            columns={columns}
            data={rows}
            emptyTitle="No providers found"
            emptyDescription="Try a different name, type or availability filter."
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
          target?.action === 'deactivate'
            ? `Deactivate ${target.provider.name}?`
            : `Reactivate ${target?.provider.name ?? 'provider'}?`
        }
        description={
          target?.action === 'deactivate' ? (
            <span className="flex flex-col gap-2">
              <span>
                Listings are hidden and open payment holds are released. Confirmed bookings stay
                valid. Affected travelers and the bound moderator are notified.
              </span>
              <span className="inline-flex items-center gap-1.5 text-status-danger">
                <WarningCircleIcon aria-hidden="true" className="size-4 shrink-0" />
                This affects every listing of this provider.
              </span>
            </span>
          ) : (
            'Listings become searchable and bookable again. Existing confirmed bookings are untouched.'
          )
        }
        confirmLabel={target?.action === 'deactivate' ? 'Deactivate provider' : 'Reactivate provider'}
        cancelLabel="Cancel"
        variant={target?.action === 'deactivate' ? 'destructive' : 'default'}
        isPending={isPending}
        onConfirm={confirmAction}
      />
    </>
  );
}

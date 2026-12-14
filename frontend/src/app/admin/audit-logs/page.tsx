import type { Metadata } from 'next';
import { List as ListIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { EmptyState } from '@/components/shared/empty-state';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse } from '@/lib/api/types';
import { formatInTimeZone } from '@/lib/format/dates';
import { requireAdmin } from '@/features/admin/server-auth';
import { AuditLogDetailSheet } from '@/features/admin/audit-log-detail-sheet';
import { ServerFilterForm } from '@/features/admin/server-filter-form';
import { ServerPagination } from '@/features/admin/server-pagination';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query';
import type { AuditLogRow } from '@/features/admin/admin-data-types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin · Audit log',
};

const AUDIT_ACTIONS = [
  'account_suspended',
  'content_deleted',
  'provider_deactivated',
  'moderator_created',
  'admin_password_reset',
  'report_decided',
  'content_hidden',
  'account_reactivated',
  'provider_reactivated',
] as const;

const FILTER_FIELDS = [
  { key: 'actorId', label: 'Actor ID (24-hex)', type: 'text' as const, placeholder: '674a1f…' },
  {
    key: 'action',
    label: 'Action',
    type: 'select' as const,
    options: AUDIT_ACTIONS.map((value) => ({
      value,
      label: value.replaceAll('_', ' '),
    })),
  },
  { key: 'targetType', label: 'Target type', type: 'text' as const, placeholder: 'post, airline…' },
  { key: 'from', label: 'From', type: 'date' as const },
  { key: 'to', label: 'To', type: 'date' as const },
];

/** Metadata is untrusted JSON — never let a nested value render as `[object Object]`. */
function formatMetadataValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '—';
    }
  }
  return String(value);
}

function formatMetadataSummary(metadata: AuditLogRow['metadata'] | null | undefined): string {
  const entries = Object.entries(metadata ?? {});
  if (entries.length === 0) return '—';
  return entries
    .map(([key, value]) => `${key}: ${formatMetadataValue(value)}`)
    .join(' · ');
}

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await requireAdmin('/admin/audit-logs'))) return null;

  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const rawActorId = firstParam(params.actorId).trim();
  const actorId = /^[0-9a-fA-F]{24}$/.test(rawActorId) ? rawActorId : '';
  const action = oneOf(firstParam(params.action), AUDIT_ACTIONS);
  const targetType = firstParam(params.targetType).trim().slice(0, 50);
  const from = firstParam(params.from);
  const to = firstParam(params.to);
  const values = {
    actorId: actorId || rawActorId,
    action: action ?? '',
    targetType,
    from,
    to,
  };
  const query = buildQuery({ page, actorId, action, targetType, from, to });

  const result = await serverApiFetch<PagedResponse<AuditLogRow>>(
    `/api/admin/audit-logs${query}`,
  );
  const rows = result.data?.data ?? [];
  const meta = result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 };
  const hasFilters = Boolean(rawActorId || action || targetType || from || to);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Audit log</h2>
        <p className="text-sm text-muted-foreground">
          Append-only record of administrative decisions.
        </p>
      </div>

      <ServerFilterForm fields={FILTER_FIELDS} values={values} />
      {rawActorId && !actorId ? (
        <p role="alert" className="text-xs text-status-danger">
          Actor IDs must be 24 hexadecimal characters. The filter was ignored.
        </p>
      ) : null}

      {!result.ok ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load the audit log</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The backend is temporarily unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No audit entries found"
          description="Try a different action, actor or date range."
          icon={<ListIcon aria-hidden="true" className="size-5" />}
          actionLabel={hasFilters ? 'Clear filters' : undefined}
          actionHref={hasFilters ? '/admin/audit-logs' : undefined}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Action</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Metadata</TableHead>
              <TableHead>When</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row._id}>
                <TableCell className="whitespace-nowrap text-sm capitalize">
                  {row.action.replaceAll('_', ' ')}
                </TableCell>
                <TableCell className="max-w-40 truncate font-mono text-xs" title={row.actorId}>
                  {row.actorId}
                </TableCell>
                <TableCell className="text-xs">
                  <span className="block truncate">{row.targetType}</span>
                  <span className="block max-w-40 truncate font-mono text-muted-foreground" title={row.targetId}>
                    {row.targetId}
                  </span>
                </TableCell>
                <TableCell className="max-w-64 truncate text-xs text-muted-foreground">
                  {formatMetadataSummary(row.metadata)}
                </TableCell>
                <TableCell className="whitespace-nowrap text-xs tabular-nums">
                  {formatInTimeZone(row.createdAt, 'UTC', 'datetime')}
                </TableCell>
                <TableCell>
                  <AuditLogDetailSheet row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ServerPagination meta={meta} pathname="/admin/audit-logs" values={values} />
    </section>
  );
}

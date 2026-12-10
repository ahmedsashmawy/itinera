import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse } from '@/lib/api/types';
import { requireAdmin } from '@/features/admin/server-auth';
import { ReportsTable } from '@/features/admin/reports-table';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query';
import type { ReportStatus, ReportTargetType, ReportView } from '@/features/admin/admin-data-types';

export const dynamic = 'force-dynamic';

const STATUS_TABS: Array<{ value: ReportStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'deleted', label: 'Deleted' },
];

const STATUSES = STATUS_TABS.map((tab) => tab.value);
const TARGET_TYPES: ReportTargetType[] = ['post', 'comment', 'review', 'itinerary'];

function tabHref(status: ReportStatus, targetType?: ReportTargetType): string {
  const params = new URLSearchParams();
  // "open" is the backend default: omit `status` entirely, never send an empty value.
  if (status !== 'open') params.set('status', status);
  if (targetType) params.set('targetType', targetType);
  const query = params.toString();
  return query ? `/admin/reports?${query}` : '/admin/reports';
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await requireAdmin('/admin/reports'))) return null;

  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const status = oneOf(firstParam(params.status), STATUSES) ?? 'open';
  const targetType = oneOf(firstParam(params.targetType), TARGET_TYPES);
  const query = buildQuery({ page, status: status === 'open' ? undefined : status, targetType });

  const result = await serverApiFetch<PagedResponse<ReportView>>(`/api/admin/reports${query}`);
  const hasFilters = status !== 'open' || targetType !== undefined;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Content reports</h2>
        <p className="text-sm text-muted-foreground">
          Dismiss a report, hide the content, or delete it. Hidden content stays visible to its
          author and administrators.
        </p>
      </div>

      <nav aria-label="Report status" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-1.5 sm:min-w-0 sm:flex-wrap">
          {STATUS_TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tabHref(tab.value, targetType)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:bg-surface-subtle hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form
        method="get"
        action="/admin/reports"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]"
      >
        {status !== 'open' ? <input type="hidden" name="status" value={status} /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-56">
          <Label htmlFor="filter-targetType">Content type</Label>
          <select
            id="filter-targetType"
            name="targetType"
            defaultValue={targetType ?? ''}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <option value="">All content types</option>
            {TARGET_TYPES.map((value) => (
              <option key={value} value={value}>
                {value.charAt(0).toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" className="sm:min-h-10">
          Apply filter
        </Button>
      </form>

      <ReportsTable
        rows={result.data?.data ?? []}
        meta={result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 }}
        status={status}
        hasFilters={hasFilters}
      />

      {!result.ok ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load reports</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The backend is temporarily unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}

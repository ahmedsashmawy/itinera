import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import { requireAdminUser } from '@/features/admin/admin-ssr-guard';
import { ReportsTable } from '@/features/admin/reports-table';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query-params';
import type { PagedRows, ReportStatus, ReportView } from '@/features/admin/admin-data-types';

export const dynamic = 'force-dynamic';

const STATUS_TABS: Array<{ value: ReportStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'hidden', label: 'Hidden' },
  { value: 'deleted', label: 'Deleted' },
];

function tabHref(status: ReportStatus): string {
  // "open" is the backend default: omit `status` entirely, never send an empty value.
  return status === 'open' ? '/admin/reports' : `/admin/reports?status=${status}`;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await requireAdminUser('/admin/reports'))) return null;

  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const status = oneOf(firstParam(params.status), [
    'open',
    'dismissed',
    'hidden',
    'deleted',
  ] as const) ?? 'open';
  const targetType = oneOf(firstParam(params.targetType), [
    'post',
    'comment',
    'review',
    'itinerary',
  ] as const);
  const query = buildQuery({ page, status: status === 'open' ? undefined : status, targetType });

  const result = await serverApiFetch<PagedRows<ReportView>>(
    `/api/admin/reports${query}`,
  );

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
                  href={tabHref(tab.value)}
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

      <ReportsTable
        rows={result.data?.data ?? []}
        meta={result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 }}
        status={status}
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

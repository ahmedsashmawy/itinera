import type { Metadata } from 'next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import { AccountsTable } from '@/features/admin/accounts-table';
import { requireAdmin } from '@/features/admin/server-auth';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query';
import type { AccountView, PagedRows } from '@/features/admin/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin · Accounts' };

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  if (!admin) return null;

  const params = await searchParams;
  const search = firstParam(params.search).trim().slice(0, 100);
  const role = oneOf(firstParam(params.role), ['user', 'moderator', 'admin'] as const);
  const status = oneOf(firstParam(params.status), ['active', 'suspended', 'deactivated'] as const);
  const page = pageNumber(firstParam(params.page));
  const query = buildQuery({ page, search, role, status });

  const result = await serverApiFetch<PagedRows<AccountView>>(`/api/admin/accounts${query}`);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Accounts</h2>
        <p className="text-sm text-muted-foreground">
          Search by name or email, filter by role and status, and manage account access.
        </p>
      </div>

      <AccountsTable
        rows={result.data?.data ?? []}
        meta={result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 }}
        filters={{ search, role, status }}
      />

      {!result.ok ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load accounts</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The backend is temporarily unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}

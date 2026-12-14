import type { Metadata } from 'next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import { requireAdmin } from '@/features/admin/server-auth';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query';
import { ProvidersTable } from '@/features/admin/providers-table';
import type { PagedRows, ProviderListItem } from '@/features/admin/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Admin · Providers' };

export default async function AdminProvidersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  if (!admin) return null;

  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const type = oneOf(firstParam(params.type), ['airline', 'hotel'] as const);
  const isActive = oneOf(firstParam(params.isActive), ['true', 'false'] as const);
  const q = firstParam(params.q).trim().slice(0, 100);
  const query = buildQuery({ page, type, isActive, q });

  const result = await serverApiFetch<PagedRows<ProviderListItem>>(
    `/api/admin/providers${query}`,
  );

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Providers</h2>
        <p className="text-sm text-muted-foreground">
          Deactivate a provider to hide its listings; confirmed bookings remain valid.
        </p>
      </div>

      <ProvidersTable
        rows={result.data?.data ?? []}
        meta={result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 }}
      />

      {!result.ok ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load providers</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The backend is temporarily unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}

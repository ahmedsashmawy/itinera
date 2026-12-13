import type { Metadata } from 'next';
import { CalendarIcon } from '@phosphor-icons/react/dist/ssr';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { EmptyState } from '@/components/shared/empty-state';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse } from '@/lib/api/types';
import { bookingStatusLabel } from '@/lib/format/labels';
import { BookingsTable } from '@/features/admin/bookings-table';
import { requireAdmin } from '@/features/admin/server-auth';
import { ServerFilterForm } from '@/features/admin/server-filter-form';
import { ServerPagination } from '@/features/admin/server-pagination';
import { buildQuery, firstParam, oneOf, pageNumber } from '@/features/admin/query';
import type { AdminBookingView } from '@/features/admin/admin-data-types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin · Bookings',
};

const FILTER_FIELDS = [
  {
    key: 'type',
    label: 'Booking type',
    type: 'select' as const,
    options: [
      { value: 'flight', label: 'Flight' },
      { value: 'hotel', label: 'Hotel' },
    ],
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select' as const,
    options: (['pending_payment', 'confirmed', 'completed', 'expired', 'cancelled'] as const).map(
      (value) => ({ value, label: bookingStatusLabel(value) }),
    ),
  },
  { key: 'from', label: 'Travel from', type: 'date' as const },
  { key: 'to', label: 'Travel to', type: 'date' as const },
];

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await requireAdmin('/admin/bookings'))) return null;

  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const type = oneOf(firstParam(params.type), ['flight', 'hotel'] as const);
  const status = oneOf(firstParam(params.status), [
    'pending_payment',
    'confirmed',
    'completed',
    'expired',
    'cancelled',
  ] as const);
  const from = firstParam(params.from);
  const to = firstParam(params.to);
  const values = { type: type ?? '', status: status ?? '', from, to };
  const query = buildQuery({ page, type, status, from, to });

  const result = await serverApiFetch<PagedResponse<AdminBookingView>>(
    `/api/admin/bookings${query}`,
  );
  const rows = result.data?.data ?? [];
  const meta = result.data?.meta ?? { page, limit: 10, total: 0, totalPages: 1 };
  const hasFilters = Boolean(type || status || from || to);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">All bookings</h2>
        <p className="text-sm text-muted-foreground">
          Read-only flight and hotel reservations. Filter by type, status and travel date.
        </p>
      </div>

      <ServerFilterForm fields={FILTER_FIELDS} values={values} />

      {!result.ok ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load bookings</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The backend is temporarily unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No bookings found"
          description="Try a different type, status or date range."
          icon={<CalendarIcon aria-hidden="true" weight="duotone" className="size-5" />}
          actionLabel={hasFilters ? 'Clear filters' : undefined}
          actionHref={hasFilters ? '/admin/bookings' : undefined}
        />
      ) : (
        <BookingsTable rows={rows} />
      )}

      <ServerPagination meta={meta} pathname="/admin/bookings" values={values} />
    </section>
  );
}

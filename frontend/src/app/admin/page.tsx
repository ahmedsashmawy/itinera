import Link from 'next/link';
import {
  ArrowRight as ArrowRightIcon,
  Building2 as BuildingsIcon,
  Flag as FlagIcon,
  List as ListIcon,
  Ticket as TicketIcon,
  Users as UsersIcon,
} from 'lucide-react';
import { serverApiFetch } from '@/lib/api/server';
import { requireAdmin } from '@/features/admin/server-auth';
import { AdminAnalytics, type AnalyticsView } from '@/features/admin/admin-analytics';
import { AnimatedNumber } from '@/components/shared/motion-primitives';
import { buildQuery, firstParam } from '@/features/admin/query';
import type { PagedRows } from '@/features/admin/types';

export const dynamic = 'force-dynamic';

const OVERVIEW_CARDS = [
  {
    href: '/admin/accounts',
    title: 'Accounts',
    description: 'Search travelers and moderators, review status, and reset passwords.',
    icon: UsersIcon,
    queryKey: 'accounts' as const,
    noun: 'registered account',
  },
  {
    href: '/admin/reports',
    title: 'Open reports',
    description: 'Dismiss, hide or delete reported content from one queue.',
    icon: FlagIcon,
    queryKey: 'reports' as const,
    noun: 'open report',
  },
  {
    href: '/admin/bookings',
    title: 'Bookings',
    description: 'Read-only flight and hotel reservations across the platform.',
    icon: TicketIcon,
    queryKey: 'bookings' as const,
    noun: 'booking',
  },
  {
    href: '/admin/audit-logs',
    title: 'Audit log',
    description: 'Trace every administrative decision with actor and timestamp.',
    icon: ListIcon,
    queryKey: 'audit' as const,
    noun: 'audit entry',
  },
];

function isoBound(value: string, endOfDay: boolean): string | undefined {
  if (!value) return undefined;
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`
    : value;
  return Number.isNaN(Date.parse(candidate)) ? undefined : candidate;
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  if (!admin) return null;

  const params = await searchParams;
  const from = firstParam(params.from);
  const to = firstParam(params.to);
  // YYYY-MM-DD strings compare lexicographically. An inverted range would make
  // the backend reject the request and used to unmount the period controls.
  const rangeError = Boolean(from && to && from > to);
  const analyticsQuery = rangeError
    ? ''
    : buildQuery({
        from: isoBound(from, false),
        to: isoBound(to, true),
      });

  const [accounts, reports, bookings, audit, analytics] = await Promise.all([
    serverApiFetch<PagedRows<unknown>>('/api/admin/accounts?page=1'),
    serverApiFetch<PagedRows<unknown>>('/api/admin/reports?page=1'),
    serverApiFetch<PagedRows<unknown>>('/api/admin/bookings?page=1'),
    serverApiFetch<PagedRows<unknown>>('/api/admin/audit-logs?page=1'),
    rangeError
      ? Promise.resolve(null)
      : serverApiFetch<AnalyticsView>(`/api/admin/analytics${analyticsQuery}`),
  ]);

  const counts = {
    accounts: accounts.data?.meta.total ?? null,
    reports: reports.data?.meta.total ?? null,
    bookings: bookings.data?.meta.total ?? null,
    audit: audit.data?.meta.total ?? null,
  };

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-xl font-semibold text-foreground">Workspace overview</h2>
        <p className="text-sm text-muted-foreground">
          Live counts for accounts, reports, bookings and audit entries.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {OVERVIEW_CARDS.map(({ href, title, description, icon: Icon, queryKey, noun }) => {
          const value = counts[queryKey];
          return (
            <Link
              key={href}
              href={href}
              className="group flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-lg bg-surface-subtle text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <ArrowRightIcon
                  aria-hidden="true"
                  className="size-4 text-muted-foreground transition-transform [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
              <p className="text-xs font-medium text-primary tabular-nums">
                {value === null ? (
                  'Count unavailable'
                ) : (
                  <>
                    <AnimatedNumber value={value} /> {noun}
                    {value === 1 ? '' : 's'}
                  </>
                )}
              </p>
            </Link>
          );
        })}
      </div>
      <AdminAnalytics
        key={`${from}:${to}`}
        analytics={analytics?.ok && analytics.data ? analytics.data : null}
        from={from}
        to={to}
        rangeError={
          rangeError ? 'The start date must be on or before the end date.' : undefined
        }
        errorMessage={
          analytics && !analytics.ok
            ? (analytics.error?.message ??
              'Analytics are unavailable right now. The rest of the console is unaffected.')
            : undefined
        }
      />
      <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-subtle/60 px-4 py-3 text-sm text-muted-foreground">
        <BuildingsIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
        Provider creation is available from this page once a moderator is assigned.
      </div>
    </section>
  );
}

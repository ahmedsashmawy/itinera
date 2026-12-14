import * as React from 'react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';

export type PageLoadingVariant =
  | 'home'
  | 'auth'
  | 'profile'
  | 'search'
  | 'detail'
  | 'table'
  | 'dashboard'
  | 'editor';

export interface ResolvedLoadingRoute {
  variant: PageLoadingVariant;
  label: string;
  authFields?: number;
}

export interface PageLoadingProps {
  variant?: PageLoadingVariant;
  label?: string;
  authFields?: number;
  className?: string;
}

const BLOG_EDIT_PATTERN = /^\/blog\/[^/]+\/edit$/;
const ITINERARY_EDIT_PATTERN = /^\/itineraries\/[^/]+\/edit$/;

function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname) return '/';
  const raw = pathname.trim().split(/[?#]/)[0] ?? '/';
  if (!raw) return '/';
  const withLeadingSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const collapsed = withLeadingSlash.replace(/\/+/g, '/');
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
}

/**
 * Resolves any Itinera route pathname to the closest layout skeleton variant
 * and status announcement, ordering specific subroutes ahead of dynamic prefixes.
 */
export function resolveLoadingRoute(
  pathname: string | null | undefined,
): ResolvedLoadingRoute {
  const path = normalizePathname(pathname);

  if (path === '/') {
    return { variant: 'home', label: 'Preparing Itinera atlas…' };
  }

  switch (path) {
    case '/login':
      return { variant: 'auth', label: 'Preparing sign in…', authFields: 2 };
    case '/register':
      return { variant: 'auth', label: 'Preparing registration…', authFields: 3 };
    case '/forgot-password':
      return { variant: 'auth', label: 'Preparing password recovery…', authFields: 1 };
    case '/reset-password':
      return { variant: 'auth', label: 'Preparing password reset…', authFields: 2 };
    case '/change-password':
      return { variant: 'auth', label: 'Checking your session…', authFields: 3 };
    case '/verify-email':
      return { variant: 'auth', label: 'Verifying email link…', authFields: 1 };
    case '/profile':
      return { variant: 'profile', label: 'Loading account & currency preferences…' };
    case '/flights/book':
      return { variant: 'editor', label: 'Preparing seat hold & passenger form…' };
    default:
      break;
  }

  if (path === '/checkout' || path.startsWith('/checkout/')) {
    return { variant: 'editor', label: 'Loading checkout & fare policies…' };
  }
  if (path === '/blog/new' || BLOG_EDIT_PATTERN.test(path)) {
    return { variant: 'editor', label: 'Opening story composer…' };
  }
  if (path === '/itineraries/new' || ITINERARY_EDIT_PATTERN.test(path)) {
    return { variant: 'editor', label: 'Loading itinerary workspace…' };
  }

  if (path === '/flights') {
    return { variant: 'search', label: 'Searching scheduled flights…' };
  }
  if (path === '/hotels') {
    return { variant: 'search', label: 'Finding available hotel stays…' };
  }
  if (path === '/itineraries/explore') {
    return { variant: 'search', label: 'Exploring public itineraries…' };
  }
  if (path === '/blog' || path === '/tags' || path.startsWith('/tags/')) {
    return { variant: 'search', label: 'Loading traveler stories…' };
  }

  if (path === '/blog/mine') {
    return { variant: 'table', label: 'Loading your stories & drafts…' };
  }
  if (path === '/bookings') {
    return { variant: 'table', label: 'Loading your bookings…' };
  }
  if (path === '/itineraries') {
    return { variant: 'table', label: 'Loading your itineraries…' };
  }
  if (path === '/notifications') {
    return { variant: 'table', label: 'Loading notifications…' };
  }
  if (path === '/favourites') {
    return { variant: 'table', label: 'Loading saved favourites…' };
  }

  if (path === '/admin') {
    return { variant: 'dashboard', label: 'Loading admin analytics…' };
  }
  if (path === '/moderator/airline') {
    return { variant: 'dashboard', label: 'Loading airline desk…' };
  }
  if (path === '/moderator/hotel') {
    return { variant: 'dashboard', label: 'Loading hotel desk…' };
  }
  if (path === '/moderator/hotel/availability') {
    return { variant: 'dashboard', label: 'Loading room occupancy grid…' };
  }

  if (path.startsWith('/admin/')) {
    return { variant: 'table', label: 'Loading admin records…' };
  }
  if (path === '/moderator' || path.startsWith('/moderator/')) {
    return { variant: 'table', label: 'Loading provider workspace…' };
  }

  if (path.startsWith('/flights/')) {
    return { variant: 'detail', label: 'Loading flight schedule & cabins…' };
  }
  if (path.startsWith('/hotels/')) {
    return { variant: 'detail', label: 'Loading hotel rooms & policies…' };
  }
  if (path.startsWith('/bookings/flights/')) {
    return { variant: 'detail', label: 'Loading flight reservation…' };
  }
  if (path.startsWith('/bookings/hotels/')) {
    return { variant: 'detail', label: 'Loading hotel reservation…' };
  }
  if (path.startsWith('/bookings/')) {
    return { variant: 'detail', label: 'Loading reservation details…' };
  }
  if (path.startsWith('/itineraries/')) {
    return { variant: 'detail', label: 'Loading itinerary chapters…' };
  }
  if (path.startsWith('/blog/')) {
    return { variant: 'detail', label: 'Loading traveler story…' };
  }
  if (path.startsWith('/authors/')) {
    return { variant: 'detail', label: 'Loading author profile…' };
  }

  return { variant: 'detail', label: 'Loading page…' };
}

function LoadingStatusLine({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2 text-xs font-medium text-muted-foreground', className)}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="size-4 shrink-0 text-primary"
      >
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 2.5V21.5M2.5 12H21.5" stroke="currentColor" strokeWidth="1.2" opacity="0.35" />
        <path
          d="M15.6 8.4L13.1 13.1L8.4 15.6L10.9 10.9L15.6 8.4Z"
          fill="var(--accent)"
          className="itinera-compass-needle"
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}

function HomeSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-9 px-4 py-8 sm:px-6 lg:gap-10 lg:px-8 lg:py-10">
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-6">
          <LoadingStatusLine label={label} />
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-11/12 rounded-lg" delayMs={60} />
            <Skeleton className="h-11 w-3/4 rounded-lg" delayMs={120} />
          </div>
          <div className="flex max-w-xl flex-col gap-2">
            <Skeleton className="h-5 w-full" delayMs={80} />
            <Skeleton className="h-5 w-5/6" delayMs={140} />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1">
            <Skeleton className="h-11 w-40 rounded-lg" delayMs={160} />
            <Skeleton className="h-6 w-36" delayMs={200} />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
            <div className="border-b border-border bg-surface-subtle/55 px-4 py-3 sm:px-5">
              <Skeleton className="h-[168px] w-full rounded-xl" delayMs={80} />
            </div>
            <div className="px-5 py-3.5 sm:px-6">
              <div className="flex items-center justify-between gap-2 pb-2.5">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-28" delayMs={60} />
              </div>
              <div className="divide-y divide-border border-t border-border">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex flex-col gap-1.5">
                      <Skeleton className="h-4 w-24" delayMs={row * 50} />
                      <Skeleton className="h-3 w-28" delayMs={row * 50 + 40} />
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <Skeleton className="h-3.5 w-24" delayMs={row * 50 + 20} />
                      <Skeleton className="h-3 w-16" delayMs={row * 50 + 60} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-border bg-surface-subtle/40 px-5 py-3 sm:px-6">
              <Skeleton className="mb-2.5 h-3.5 w-44" delayMs={100} />
              <div className="grid grid-cols-1 gap-x-4 gap-y-2.5 sm:grid-cols-3">
                {[0, 1, 2].map((cell) => (
                  <div key={cell} className="flex flex-col gap-1">
                    <Skeleton className="h-3 w-16" delayMs={120 + cell * 40} />
                    <Skeleton className="h-4 w-28" delayMs={150 + cell * 40} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-4 flex flex-wrap gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" delayMs={50} />
          <Skeleton className="h-9 w-36 rounded-lg" delayMs={100} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-11 w-full rounded-lg" delayMs={40} />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={90} />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={140} />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={190} />
        </div>
      </section>

      <section className="grid gap-10 border-t border-border pt-10 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col divide-y divide-border lg:col-span-7">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-start gap-4 py-5 first:pt-0 last:pb-0">
              <Skeleton className="size-10 shrink-0 rounded-lg" delayMs={item * 70} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-5 w-56 max-w-full" delayMs={item * 70 + 30} />
                <Skeleton className="h-4 w-full" delayMs={item * 70 + 60} />
                <Skeleton className="h-4 w-4/5" delayMs={item * 70 + 90} />
              </div>
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col justify-between gap-6 rounded-2xl border border-border bg-surface-subtle/60 p-7 lg:col-span-5">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-full" />
            <Skeleton className="h-7 w-4/5" delayMs={60} />
            <Skeleton className="mt-1 h-4 w-full" delayMs={100} />
            <Skeleton className="h-4 w-3/4" delayMs={140} />
          </div>
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-10 w-40 rounded-lg" delayMs={160} />
            <Skeleton className="h-10 w-32 rounded-lg" delayMs={210} />
          </div>
        </div>
      </section>
    </div>
  );
}

function AuthSkeleton({ label, authFields }: { label: string; authFields: number }) {
  const fieldCount = Math.max(1, Math.min(4, authFields));

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-[1200px] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
        <LoadingStatusLine label={label} />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-52 max-w-full" />
          <Skeleton className="h-4 w-full" delayMs={60} />
          <Skeleton className="h-4 w-4/5" delayMs={100} />
        </div>
        <div className="flex flex-col gap-4 pt-1">
          {Array.from({ length: fieldCount }, (_, idx) => (
            <div key={idx} className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-24" delayMs={idx * 60} />
              <Skeleton className="h-10 w-full rounded-lg" delayMs={idx * 60 + 35} />
            </div>
          ))}
        </div>
        <Skeleton className="h-10 w-full rounded-lg" delayMs={180} />
        <Skeleton className="mx-auto h-4 w-44" delayMs={220} />
      </div>
    </div>
  );
}

function ProfileSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2">
        <LoadingStatusLine label={label} />
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" delayMs={60} />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-6 w-52 max-w-full" />
            <Skeleton className="h-6 w-28 rounded-full" delayMs={50} />
          </div>
          <Skeleton className="h-4 w-4/5" delayMs={80} />
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-10 w-full rounded-lg" delayMs={40} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-28" delayMs={70} />
              <Skeleton className="h-10 w-full rounded-lg" delayMs={100} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-28" delayMs={120} />
                <Skeleton className="h-10 w-full rounded-lg" delayMs={150} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-32" delayMs={140} />
                <Skeleton className="h-10 w-full rounded-lg" delayMs={170} />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Skeleton className="h-10 w-36 rounded-lg" delayMs={200} />
            <Skeleton className="h-10 w-28 rounded-lg" delayMs={240} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-full" delayMs={60} />
            <Skeleton className="h-10 w-40 rounded-lg" delayMs={120} />
          </div>
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
            <Skeleton className="h-6 w-40" delayMs={80} />
            <Skeleton className="h-4 w-11/12" delayMs={130} />
            <Skeleton className="h-10 w-44 rounded-lg" delayMs={180} />
          </div>
        </div>
      </div>
    </div>
  );
}

function SearchSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2">
        <LoadingStatusLine label={label} />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" delayMs={60} />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={50} />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={100} />
          <Skeleton className="h-11 w-full rounded-lg" delayMs={150} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="flex min-w-0 flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-3">
          <Skeleton className="h-5 w-28" />
          {[0, 1, 2].map((group) => (
            <div key={group} className="flex flex-col gap-2.5 border-t border-border pt-4">
              <Skeleton className="h-4 w-24" delayMs={group * 70} />
              <Skeleton className="h-4 w-full" delayMs={group * 70 + 35} />
              <Skeleton className="h-4 w-4/5" delayMs={group * 70 + 70} />
            </div>
          ))}
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:col-span-9">
          {[0, 1, 2, 3].map((card) => (
            <div
              key={card}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-5 w-24 rounded-full" delayMs={card * 70} />
                  <Skeleton className="h-5 w-40 max-w-full" delayMs={card * 70 + 35} />
                </div>
                <Skeleton className="h-6 w-3/4" delayMs={card * 70 + 60} />
                <Skeleton className="h-4 w-1/2" delayMs={card * 70 + 90} />
              </div>
              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <Skeleton className="h-7 w-28" delayMs={card * 70 + 50} />
                <Skeleton className="h-9 w-32 rounded-lg" delayMs={card * 70 + 100} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DetailSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2.5">
        <LoadingStatusLine label={label} />
        <Skeleton className="h-4 w-48 max-w-full" />
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-9 w-80 max-w-full" delayMs={50} />
          <Skeleton className="h-6 w-24 rounded-full" delayMs={90} />
        </div>
        <Skeleton className="h-4 w-72 max-w-full" delayMs={110} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <Skeleton className="h-56 w-full rounded-2xl sm:h-72" />
          {[0, 1].map((section) => (
            <div
              key={section}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
            >
              <Skeleton className="h-6 w-48" delayMs={section * 80} />
              <Skeleton className="h-4 w-full" delayMs={section * 80 + 40} />
              <Skeleton className="h-4 w-11/12" delayMs={section * 80 + 80} />
              <Skeleton className="h-4 w-3/4" delayMs={section * 80 + 120} />
            </div>
          ))}
        </div>

        <aside className="min-w-0 lg:col-span-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-baseline justify-between gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-28" delayMs={60} />
            </div>
            <div className="flex flex-col gap-2.5 border-y border-border py-4">
              <Skeleton className="h-4 w-full" delayMs={90} />
              <Skeleton className="h-4 w-5/6" delayMs={130} />
              <Skeleton className="h-4 w-2/3" delayMs={170} />
            </div>
            <Skeleton className="h-11 w-full rounded-lg" delayMs={200} />
            <Skeleton className="h-10 w-full rounded-lg" delayMs={240} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function TableSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <LoadingStatusLine label={label} />
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" delayMs={60} />
        </div>
        <Skeleton className="h-10 w-36 rounded-lg" delayMs={90} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <Skeleton className="h-10 w-56 max-w-full rounded-lg" />
        <Skeleton className="h-10 w-36 rounded-lg" delayMs={60} />
        <Skeleton className="h-10 w-32 rounded-lg" delayMs={120} />
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-3 gap-3 border-b border-border bg-surface-subtle/60 px-4 py-3 sm:grid-cols-5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-24" delayMs={30} />
          <Skeleton className="h-4 w-20" delayMs={60} />
          <Skeleton className="hidden h-4 w-20 sm:block" delayMs={90} />
          <Skeleton className="hidden h-4 w-16 justify-self-end sm:block" delayMs={120} />
        </div>
        <div className="divide-y divide-border">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid grid-cols-3 items-center gap-3 px-4 py-3.5 sm:grid-cols-5">
              <Skeleton className="h-4 w-4/5" delayMs={row * 55} />
              <Skeleton className="h-4 w-3/4" delayMs={row * 55 + 25} />
              <Skeleton className="h-6 w-20 rounded-full" delayMs={row * 55 + 50} />
              <Skeleton className="hidden h-4 w-24 sm:block" delayMs={row * 55 + 75} />
              <Skeleton className="hidden h-8 w-20 justify-self-end rounded-md sm:block" delayMs={row * 55 + 100} />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-4 w-36" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-20 rounded-lg" delayMs={50} />
          <Skeleton className="h-9 w-20 rounded-lg" delayMs={100} />
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <LoadingStatusLine label={label} />
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" delayMs={60} />
        </div>
        <Skeleton className="h-10 w-40 rounded-lg" delayMs={90} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((kpi) => (
          <div
            key={kpi}
            className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)]"
          >
            <Skeleton className="h-4 w-28" delayMs={kpi * 55} />
            <Skeleton className="h-8 w-24" delayMs={kpi * 55 + 35} />
            <Skeleton className="h-3.5 w-36" delayMs={kpi * 55 + 70} />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-6 w-48 max-w-full" />
            <Skeleton className="h-8 w-28 rounded-lg" delayMs={60} />
          </div>
          <div className="grid h-56 grid-cols-6 items-end gap-3 pt-4">
            <Skeleton className="h-24 w-full rounded-t-lg" />
            <Skeleton className="h-36 w-full rounded-t-lg" delayMs={50} />
            <Skeleton className="h-44 w-full rounded-t-lg" delayMs={100} />
            <Skeleton className="h-32 w-full rounded-t-lg" delayMs={150} />
            <Skeleton className="h-48 w-full rounded-t-lg" delayMs={200} />
            <Skeleton className="h-40 w-full rounded-t-lg" delayMs={250} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] lg:col-span-5">
          <Skeleton className="h-6 w-40" />
          <div className="divide-y divide-border">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4 w-3/4" delayMs={row * 60} />
                  <Skeleton className="h-3.5 w-1/2" delayMs={row * 60 + 35} />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" delayMs={row * 60 + 50} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function EditorSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2.5">
        <LoadingStatusLine label={label} />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-2 w-full max-w-md rounded-full" delayMs={70} />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          {[0, 1].map((panel) => (
            <div
              key={panel}
              className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <Skeleton className="h-6 w-48 max-w-full" delayMs={panel * 80} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-24" delayMs={panel * 80 + 30} />
                  <Skeleton className="h-10 w-full rounded-lg" delayMs={panel * 80 + 60} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-28" delayMs={panel * 80 + 45} />
                  <Skeleton className="h-10 w-full rounded-lg" delayMs={panel * 80 + 75} />
                </div>
              </div>
              <Skeleton className="h-24 w-full rounded-lg" delayMs={panel * 80 + 110} />
            </div>
          ))}
        </div>

        <aside className="min-w-0 lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
            <Skeleton className="h-6 w-40" />
            <div className="flex flex-col gap-3 border-y border-border py-4">
              <div className="flex justify-between gap-3">
                <Skeleton className="h-4 w-28" delayMs={40} />
                <Skeleton className="h-4 w-20" delayMs={70} />
              </div>
              <div className="flex justify-between gap-3">
                <Skeleton className="h-4 w-32" delayMs={90} />
                <Skeleton className="h-4 w-20" delayMs={120} />
              </div>
              <div className="flex justify-between gap-3">
                <Skeleton className="h-5 w-24" delayMs={140} />
                <Skeleton className="h-6 w-28" delayMs={170} />
              </div>
            </div>
            <Skeleton className="h-11 w-full rounded-lg" delayMs={200} />
          </div>
        </aside>
      </div>
    </div>
  );
}

/**
 * Route-aware loading layout shell combining a delayed compositor top sweep bar,
 * a subtle Itinera compass indicator, and a zero-CLS skeleton tailored to the route.
 */
export function PageLoading({
  variant = 'detail',
  label = 'Loading page…',
  authFields = 2,
  className,
}: PageLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-loading-variant={variant}
      className={cn('relative', className)}
    >
      <div
        aria-hidden="true"
        className="itinera-progress-track pointer-events-none fixed inset-x-0 top-16 z-30 h-0.5 overflow-hidden bg-border/45"
      >
        <div className="itinera-progress-bar h-full w-2/5 rounded-full bg-accent" />
      </div>

      {variant === 'home' && <HomeSkeleton label={label} />}
      {variant === 'auth' && <AuthSkeleton label={label} authFields={authFields} />}
      {variant === 'profile' && <ProfileSkeleton label={label} />}
      {variant === 'search' && <SearchSkeleton label={label} />}
      {variant === 'detail' && <DetailSkeleton label={label} />}
      {variant === 'table' && <TableSkeleton label={label} />}
      {variant === 'dashboard' && <DashboardSkeleton label={label} />}
      {variant === 'editor' && <EditorSkeleton label={label} />}
    </div>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Check as CheckIcon } from 'lucide-react';
import { CircleCheckIcon } from '@/components/icons/circle-check-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { toast } from 'sonner';
import { KiboDataTable } from '@/components/kibo/data-table';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/empty-state';
import { RelativeTime } from '@/components/shared/relative-time';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { Spinner } from '@/components/shared/spinner';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';
import { formatEffectiveDate } from './effective-date';
import { bookingNotificationHref } from './notification-bell';
import type { NotificationListResponse, NotificationRow } from './notification-bell';

export interface NotificationsInboxProps {
  initialData: NotificationListResponse;
  initialPage: number;
  initialUnread: boolean;
}

const NOTIFICATION_LABELS: Record<NotificationRow['type'], string> = {
  booking_confirmed: 'Booking confirmed',
  booking_cancelled: 'Booking cancelled',
  refund_issued: 'Refund issued',
  schedule_changed: 'Schedule changed',
  account_suspended: 'Account suspended',
  provider_deactivated: 'Provider deactivated',
};

function payloadSummary(row: NotificationRow): string {
  const parts: string[] = [];
  const payload = row.payload;
  if (typeof payload.reference === 'string') parts.push(payload.reference);
  if (payload.bookingType === 'flight' || payload.bookingType === 'hotel') {
    parts.push(payload.bookingType);
  }
  if (typeof payload.amountMinor === 'number') {
    parts.push(formatMoney(payload.amountMinor, payload.currency ?? PLATFORM_CURRENCY));
  }
  if (typeof payload.status === 'string') parts.push(payload.status);
  if (typeof payload.effectiveDate === 'string') parts.push(formatEffectiveDate(payload.effectiveDate));
  return parts.length > 0 ? parts.join(' · ') : 'Open the related item for details.';
}

function displayDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

/** GEN-01-B: semantic, theme-safe tone for the optional email delivery pill. */
function emailToneClass(status: string): string {
  switch (status) {
    case 'sent':
      return 'text-status-confirmed';
    case 'pending':
      return 'text-status-pending';
    case 'failed':
      return 'text-status-danger';
    default:
      return 'text-muted-foreground';
  }
}

/** GEN-01: interactive notification inbox with mark-one and mark-all actions. */
export function NotificationsInbox({
  initialData,
  initialPage,
  initialUnread,
}: NotificationsInboxProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { redirectToLogin } = useAuth();
  const { ref, triggerProps } = useIconTrigger();
  // The URL is the source of truth: browser back/forward and shared links must
  // update the inbox without relying on one-time useState initializers.
  const pageParam = Number.parseInt(searchParams.get('page') ?? '', 10);
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? pageParam : 1;
  const unread = searchParams.get('unread') === 'true';

  const { data, isFetching, isError, isPlaceholderData } = useQuery<NotificationListResponse>({
    queryKey: ['notifications', 'inbox', page, unread],
    queryFn: () =>
      apiFetch<NotificationListResponse>(
        `/api/notifications?page=${page}${unread ? '&unread=true' : ''}`,
      ),
    initialData:
      page === initialPage && unread === initialUnread ? initialData : undefined,
    staleTime: 10_000,
    // Keep the previous page/filter visible while the next one loads so the
    // inbox never flashes "Your inbox is empty" during navigation.
    placeholderData: keepPreviousData,
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin('/notifications');
        return;
      }
      toast.error('Could not mark that notification as read. Please try again.');
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All notifications are now marked as read.');
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin('/notifications');
        return;
      }
      toast.error('Could not update your notifications. Please try again.');
    },
  });

  const rows = data?.data ?? [];
  const unreadCount = data?.meta.unreadCount ?? 0;

  const columns = React.useMemo<ColumnDef<NotificationRow>[]>(
    () => [
      {
        accessorKey: 'type',
        header: 'Update',
        cell: ({ row }) => {
          const href = bookingNotificationHref(row.original);
          const details = (
            <>
              <span className="font-medium text-foreground">
                {NOTIFICATION_LABELS[row.original.type]}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {payloadSummary(row.original)}
              </span>
            </>
          );
          return (
            <div className="flex min-w-0 flex-col gap-1">
              {href ? (
                <Link
                  href={href}
                  className="flex min-w-0 flex-col gap-1 rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {details}
                </Link>
              ) : (
                details
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Received',
        cell: ({ row }) => {
          const absolute = displayDate(row.original.createdAt);
          return (
            <RelativeTime
              iso={row.original.createdAt}
              fallback={absolute}
              title={absolute}
              className="whitespace-nowrap text-xs text-muted-foreground tabular-nums"
            />
          );
        },
      },
      {
        id: 'state',
        header: 'State',
        cell: ({ row }) => (
          <div className="flex flex-col gap-1.5">
            {row.original.readAt ? (
              <span className="text-xs text-muted-foreground">Read</span>
            ) : (
              <span className="w-fit rounded-full bg-accent/12 px-2 py-0.5 text-xs font-medium text-accent-strong">
                Unread
              </span>
            )}
            {row.original.emailStatus ? (
              <span
                className={`w-fit rounded-full border border-border px-2 py-0.5 text-xs font-medium tabular-nums ${emailToneClass(row.original.emailStatus)}`}
                title="Delivery status of the optional email copy"
              >
                Email: {row.original.emailStatus}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: 'actions',
        header: 'Action',
        cell: ({ row }) =>
          row.original.readAt ? null : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9"
              disabled={markRead.isPending}
              aria-label={`Mark ${NOTIFICATION_LABELS[row.original.type]} as read`}
              onClick={() => markRead.mutate(row.original._id)}
            >
              <CheckIcon aria-hidden="true" className="size-4" />
            </Button>
          ),
      },
    ],
    [markRead],
  );

  const goToPage = (nextPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage === 1) params.delete('page');
    else params.set('page', String(nextPage));
    if (unread) params.set('unread', 'true');
    const query = params.toString();
    router.replace(query ? `/notifications?${query}` : '/notifications');
  };

  const toggleUnread = (nextUnread: boolean) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextUnread) params.set('unread', 'true');
    else params.delete('unread');
    params.delete('page');
    const query = params.toString();
    router.replace(query ? `/notifications?${query}` : '/notifications');
  };

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter notifications" className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={unread ? 'outline' : 'default'}
            size="sm"
            aria-pressed={!unread}
            onClick={() => toggleUnread(false)}
          >
            All notifications
          </Button>
          <Button
            type="button"
            variant={unread ? 'default' : 'outline'}
            size="sm"
            aria-pressed={unread}
            onClick={() => toggleUnread(true)}
          >
            Unread
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={unreadCount === 0 || markAllRead.isPending}
          onClick={() => markAllRead.mutate()}
          {...triggerProps}
        >
          {markAllRead.isPending ? (
            <Spinner />
          ) : (
            <CircleCheckIcon
              ref={ref}
              size={16}
              aria-hidden="true"
              className="size-4"
            />
          )}
          Mark all as read
        </Button>
      </div>

      {isError ? (
        <div role="alert" className="rounded-xl border border-status-danger-border bg-status-danger-bg p-5 text-sm text-status-danger">
          We could not load your notifications. Try refreshing the page.
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          headingAs="h2"
          title={unread ? 'No unread notifications' : 'Your inbox is empty'}
          description={
            unread
              ? 'You are all caught up. Switch to all notifications to see earlier updates.'
              : 'Booking, refund and account updates will appear here.'
          }
          actionLabel={unread ? 'Show all notifications' : undefined}
          onAction={unread ? () => toggleUnread(false) : undefined}
        />
      ) : (
        <div className={`overflow-x-auto rounded-xl border border-border bg-card shadow-[var(--shadow-card)] transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          <KiboDataTable
            sortable={false}
            columns={columns}
            data={rows}
            emptyTitle="Nothing here yet"
            emptyDescription="No notifications matched this filter."
          />
        </div>
      )}

      {isFetching ? (
        <p role="status" className="text-xs text-muted-foreground">
          {isPlaceholderData ? 'Loading…' : 'Refreshing…'}
        </p>
      ) : null}

      {data ? (
        <PaginationBar meta={data.meta} onPageChange={goToPage} />
      ) : null}

      <p className="text-xs text-muted-foreground">
        <Link href="/profile" className="underline underline-offset-2">Manage your profile</Link>
      </p>
    </section>
  );
}

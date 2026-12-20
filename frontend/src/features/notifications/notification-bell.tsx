'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, m } from 'motion/react';
import { ArrowRight as ArrowRightIcon, Check as CheckIcon } from 'lucide-react';
import { BellIcon } from '@/components/icons/bell-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import Link from 'next/link';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { EmptyState } from '@/components/shared/empty-state';
import { RelativeTime } from '@/components/shared/relative-time';
import { Spinner } from '@/components/shared/spinner';
import { apiFetch } from '@/lib/api/client';
import type { PageMeta } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatMoney, PLATFORM_CURRENCY } from '@/lib/format/money';

export interface NotificationPayload {
  reference?: string;
  bookingType?: 'flight' | 'hotel';
  bookingId?: string;
  status?: string;
  amountMinor?: number;
  currency?: string;
  effectiveDate?: string;
}

export interface NotificationRow {
  _id: string;
  type:
    | 'booking_confirmed'
    | 'booking_cancelled'
    | 'refund_issued'
    | 'schedule_changed'
    | 'account_suspended'
    | 'provider_deactivated';
  payload: NotificationPayload;
  readAt?: string;
  emailStatus?: string;
  createdAt: string;
}

export interface NotificationListResponse {
  data: NotificationRow[];
  meta: PageMeta & { unreadCount: number };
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
  if (row.payload.reference) parts.push(row.payload.reference);
  if (row.payload.bookingType) parts.push(row.payload.bookingType);
  if (typeof row.payload.amountMinor === 'number') {
    parts.push(formatMoney(row.payload.amountMinor, row.payload.currency ?? PLATFORM_CURRENCY));
  }
  if (row.payload.status) parts.push(row.payload.status);
  return parts.length > 0 ? parts.join(' · ') : NOTIFICATION_LABELS[row.type];
}

function displayDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

/** Deep-link a booking notification to its flight/hotel detail page. */
export function bookingNotificationHref(row: NotificationRow): string | null {
  const { bookingId, bookingType } = row.payload;
  if (!bookingId) return null;
  if (bookingType === 'flight') return `/bookings/flights/${bookingId}`;
  if (bookingType === 'hotel') return `/bookings/hotels/${bookingId}`;
  return null;
}

/**
 * GEN-01: Header bell with a live unread badge. Data comes from the same
 * paginated inbox endpoint the /notifications route uses, so the counter and
 * the list can never disagree.
 */
export function NotificationBell() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);

  const { data, isError } = useQuery<NotificationListResponse>({
    queryKey: ['notifications', 'bell'],
    queryFn: () => apiFetch<NotificationListResponse>('/api/notifications?page=1&unread=true'),
    enabled: Boolean(user),
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => {
      toast.error('Could not mark that notification as read. Please try again.');
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'bell'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'inbox'] });
      toast.success('All notifications are now marked as read.');
    },
    onError: () => {
      toast.error('Could not update your notifications. Please try again.');
    },
  });

  const unreadCount = data?.meta.unreadCount ?? 0;
  const { ref: bellRef, start: ringBell, triggerProps: bellTriggerProps } = useIconTrigger();
  const prevUnreadRef = React.useRef(0);

  React.useEffect(() => {
    if (unreadCount > prevUnreadRef.current) {
      ringBell();
    }
    prevUnreadRef.current = unreadCount;
  }, [unreadCount, ringBell]);
  const unreadRows = React.useMemo(
    () => (data?.data ?? []).filter((row) => !row.readAt).slice(0, 5),
    [data?.data],
  );
  const ariaLabel =
    unreadCount > 0
      ? `Notifications, ${unreadCount} unread`
      : 'Notifications, no unread items';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={ariaLabel}
          className="relative size-11"
          {...bellTriggerProps}
        >
          <BellIcon
            ref={bellRef}
            size={18}
            aria-hidden="true"
            className="size-4.5"
          />
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute right-0.5 top-0.5 flex size-4 min-w-4 items-center justify-center rounded-full bg-accent px-0.5 text-xs font-semibold leading-none text-accent-foreground tabular-nums"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h3 className="font-display text-base font-semibold text-foreground">Notifications</h3>
          {unreadCount > 0 ? (
            <div className="flex items-center gap-2">
              <Badge variant="accent" className="tabular-nums">
                {unreadCount} unread
              </Badge>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={markAllRead.isPending}
                aria-busy={markAllRead.isPending || undefined}
                onClick={() => markAllRead.mutate()}
              >
                {markAllRead.isPending && <Spinner />}
                Mark all as read
              </Button>
            </div>
          ) : null}
        </div>

        {isError ? (
          <p role="alert" className="px-4 py-6 text-sm text-muted-foreground">
            We could not load your notifications. Please try again in a moment.
          </p>
        ) : unreadRows.length === 0 ? (
          unreadCount > 0 ? (
            <p role="status" className="px-4 py-6 text-sm text-muted-foreground">
              You have {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}. Open all
              notifications to read them.
            </p>
          ) : (
            <EmptyState
              className="border-0 px-4 py-8"
              title="You are all caught up"
              description="Booking, refund and account updates will appear here."
              headingAs="h4"
            />
          )
        ) : (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto">
            <AnimatePresence mode="popLayout" initial={false}>
              {unreadRows.map((row) => {
                const href = bookingNotificationHref(row);
                const absolute = displayDate(row.createdAt);
                const details = (
                  <>
                    <p className="text-sm font-medium text-foreground">
                      {NOTIFICATION_LABELS[row.type]}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {payloadSummary(row)}
                    </p>
                    {absolute ? (
                      <RelativeTime
                        iso={row.createdAt}
                        fallback={absolute}
                        title={absolute}
                        className="text-xs text-muted-foreground tabular-nums"
                      />
                    ) : null}
                  </>
                );
                const markingRow = markRead.isPending && markRead.variables === row._id;
                return (
                  <m.li
                    key={row._id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.18 }}
                    className="flex items-start gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      {href ? (
                        <Link
                          href={href}
                          onClick={() => {
                            markRead.mutate(row._id);
                            setOpen(false);
                          }}
                          className="flex min-w-0 flex-col gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {details}
                        </Link>
                      ) : (
                        details
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 shrink-0"
                      disabled={markRead.isPending}
                      aria-busy={markingRow || undefined}
                      aria-label={`Mark ${NOTIFICATION_LABELS[row.type]} as read`}
                      onClick={() => markRead.mutate(row._id)}
                    >
                      {markingRow ? (
                        <Spinner />
                      ) : (
                        <CheckIcon aria-hidden="true" className="size-4" />
                      )}
                    </Button>
                  </m.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}

        <div className="border-t border-border px-4 py-3">
          <Button asChild variant="link" size="sm" className="w-full justify-between px-0">
            <Link href="/notifications" onClick={() => setOpen(false)}>
              View all notifications
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

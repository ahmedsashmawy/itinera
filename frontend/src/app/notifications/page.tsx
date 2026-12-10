import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { NotificationsInbox } from '@/features/notifications/notifications-inbox';
import type { NotificationListResponse } from '@/features/notifications/notification-bell';
import { firstParam, pageNumber } from '@/features/admin/query';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Notifications',
};

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const page = pageNumber(firstParam(params.page));
  const unread = firstParam(params.unread) === 'true';

  const result = await serverApiFetch<NotificationListResponse>(
    `/api/notifications?page=${page}${unread ? '&unread=true' : ''}`,
  );

  if (!result.ok || !result.data) {
    // ACC-10: only a missing session owns the return path. A 403 can be the
    // ACC-07a password-change gate, and backend outages must not look like a
    // sign-out — both stay on this page with a recoverable alert.
    if (result.status === 401) {
      redirect('/login?next=%2Fnotifications');
    }
    if (result.status === 403) {
      const authMe = await serverApiFetch<UserProfile>('/api/auth/me');
      if (authMe.ok && authMe.data?.mustChangePassword === true) {
        redirect('/change-password');
      }
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-semibold text-foreground">Notifications</h1>
        <p className="text-sm text-muted-foreground">
          Booking, refund, schedule and account updates, newest first.
        </p>
      </header>
      {!result.ok || !result.data ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load notifications</AlertTitle>
          <AlertDescription>
            {result.error?.message ?? 'The notification service is unavailable. Try again shortly.'}
          </AlertDescription>
        </Alert>
      ) : (
        <NotificationsInbox
          initialData={result.data}
          initialPage={page}
          initialUnread={unread}
        />
      )}
    </div>
  );
}

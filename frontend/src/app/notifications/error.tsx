'use client';

import { AdminRouteError } from '@/features/admin/admin-route-error';

export default function NotificationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AdminRouteError error={error} reset={reset} backHref="/" backLabel="Return home" />;
}

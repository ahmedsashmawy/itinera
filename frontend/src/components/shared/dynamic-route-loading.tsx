'use client';

import { usePathname } from 'next/navigation';
import { PageLoading, resolveLoadingRoute } from '@/components/shared/page-loading';

/**
 * Client fallback boundary for routes without their own `loading.tsx`, matching
 * the active pathname to its corresponding Meridian layout skeleton dynamically.
 */
export function DynamicRouteLoading() {
  const pathname = usePathname();
  const resolved = resolveLoadingRoute(pathname);

  return (
    <PageLoading
      variant={resolved.variant}
      label={resolved.label}
      authFields={resolved.authFields}
    />
  );
}

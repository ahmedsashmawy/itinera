'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { roleHomePath } from '@/lib/auth/safe-next';
import { Button } from '@/components/ui/button';

/**
 * Auth-aware secondary CTA on the `/` workspace card while keeping `app/page.tsx` strictly cookie-free ISR.
 */
export function HomeAccountCta() {
  const { user, isLoading } = useAuth();

  const targetHref =
    !isLoading && user
      ? user.role === 'user'
        ? '/bookings'
        : roleHomePath(user.role, user.providerType)
      : '/register';

  const targetLabel =
    !isLoading && user
      ? user.role === 'user'
        ? 'My bookings'
        : 'Open workspace'
      : 'Create account';

  return (
    <Button
      asChild
      variant="outline"
      className="border-primary-foreground/75 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground focus-visible:outline-primary-foreground"
    >
      <Link href={targetHref}>{targetLabel}</Link>
    </Button>
  );
}

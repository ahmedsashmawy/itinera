'use client';

import * as React from 'react';
import { apiFetch } from '@/lib/api/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export function ResendVerificationButton({ email }: { email?: string }) {
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  if (!email) return null;

  const handleResend = async () => {
    setPending(true);
    try {
      await apiFetch<{ sent: boolean }>('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSent(true);
      toast.success('Verification email requested. Check your inbox or outbox.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not resend verification email.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={pending || sent} onClick={handleResend}>
      {sent ? 'Verification link sent' : pending ? 'Sending...' : 'Resend verification link'}
    </Button>
  );
}

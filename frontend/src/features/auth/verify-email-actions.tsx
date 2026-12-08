'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function VerifyEmailActions({ verified }: { verified: boolean }) {
  const { user, refreshUser } = useAuth();
  const [emailInput, setEmailInput] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const effectiveEmail = emailInput ?? user?.email ?? '';

  React.useEffect(() => {
    if (verified) {
      void refreshUser();
    }
  }, [refreshUser, verified]);

  if (verified) return null;

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = effectiveEmail.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Enter the email address associated with your account.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiFetch<{ sent: boolean }>('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: cleaned }),
      });
      setSent(true);
      toast.success('Verification email requested. Check your inbox or outbox.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not resend verification email.';
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Alert variant="warning">
        <AlertTitle>Need a fresh 24-hour verification link?</AlertTitle>
        <AlertDescription>
          Enter your account email below to request a new verification message immediately.
        </AlertDescription>
      </Alert>

      <form onSubmit={handleResend} className="flex flex-col gap-2" noValidate>
        <Label htmlFor="verify-resend-email">Account email</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="verify-resend-email"
            type="email"
            autoComplete="email"
            placeholder="nour@example.com"
            value={effectiveEmail}
            onChange={(e) => {
              setEmailInput(e.target.value);
              setSent(false);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'verify-resend-error' : undefined}
            disabled={pending}
          />
          <Button type="submit" variant="outline" disabled={pending || sent} className="shrink-0">
            {sent ? 'Link sent' : pending ? 'Sending…' : 'Resend link'}
          </Button>
        </div>
        {error && (
          <p id="verify-resend-error" className="text-xs text-status-danger">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

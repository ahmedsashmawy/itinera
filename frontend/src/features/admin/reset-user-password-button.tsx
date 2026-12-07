'use client';

import * as React from 'react';
import { CheckIcon, CopyIcon, KeyRoundIcon, ShieldAlertIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';

export interface AdminResetPasswordResponse {
  userId: string;
  temporaryPassword: string;
  mustChangePassword: true;
}

export interface ResetUserPasswordButtonProps {
  userId: string;
  userName: string;
  onReset?: (temporaryPassword: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * ACC-07a: Issues a one-time temporary password via
 * `POST /api/admin/users/:id/reset-password` after ConfirmDialog confirmation.
 * Keeps the generated secret in local component state only (never browser storage).
 */
export function ResetUserPasswordButton({
  userId,
  userName,
  onReset,
  disabled = false,
  className,
}: ResetUserPasswordButtonProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);
  const [temporaryPassword, setTemporaryPassword] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCopyTimer = React.useCallback(() => {
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => clearCopyTimer, [clearCopyTimer]);

  const handleResultOpenChange = (open: boolean) => {
    if (!open) {
      clearCopyTimer();
      setTemporaryPassword(null);
      setCopied(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsPending(true);
    try {
      const result = await apiFetch<AdminResetPasswordResponse>(
        `/api/admin/users/${encodeURIComponent(userId)}/reset-password`,
        { method: 'POST' },
      );
      setConfirmOpen(false);
      setCopied(false);
      setTemporaryPassword(result.temporaryPassword);
      onReset?.(result.temporaryPassword);
      toast.success(`Temporary password issued for ${userName}.`);
    } catch (error) {
      setConfirmOpen(false);
      const message =
        error instanceof ApiRequestError
          ? error.message
          : 'Could not reset password. Please try again.';
      toast.error(message);
    } finally {
      setIsPending(false);
    }
  };

  const handleCopy = async () => {
    if (!temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      clearCopyTimer();
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
      toast.success('Temporary password copied.');
    } catch {
      toast.error('Could not access clipboard. Copy the password manually.');
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || isPending}
        className={className}
        onClick={() => setConfirmOpen(true)}
      >
        <KeyRoundIcon data-icon="inline-start" />
        Reset password
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Reset password for ${userName}?`}
        description={`A one-time temporary password will be issued for ${userName}. All active sessions will be revoked immediately, any login lockout will be cleared, and they must choose a new password on next sign-in.`}
        confirmLabel="Reset password"
        cancelLabel="Cancel"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleConfirmReset}
      />

      <Dialog open={Boolean(temporaryPassword)} onOpenChange={handleResultOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password ready</DialogTitle>
            <DialogDescription>
              Share this one-time password securely with {userName}. It will not be shown again,
              and they must set a new password at next sign-in.
            </DialogDescription>
          </DialogHeader>

          <Alert variant="warning">
            <ShieldAlertIcon />
            <AlertTitle>Shown once only</AlertTitle>
            <AlertDescription>
              All active sessions were revoked and any login lockout was cleared.
            </AlertDescription>
          </Alert>

          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={temporaryPassword ?? ''}
              aria-label="Temporary password"
              className="font-mono tracking-wider"
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? (
                <>
                  <CheckIcon data-icon="inline-start" />
                  Copied
                </>
              ) : (
                <>
                  <CopyIcon data-icon="inline-start" />
                  Copy
                </>
              )}
            </Button>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => handleResultOpenChange(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

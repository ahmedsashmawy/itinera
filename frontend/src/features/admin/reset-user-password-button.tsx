'use client';

import * as React from 'react';
import { KeyRound as KeyIcon, ShieldAlert as ShieldWarningIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { CopyButton } from '@/components/shared/copy-button';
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
  /** Why the action is unavailable, announced and shown on hover when disabled. */
  disabledReason?: string;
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
  disabledReason,
  className,
}: ResetUserPasswordButtonProps) {
  const reasonId = React.useId();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);
  const [temporaryPassword, setTemporaryPassword] = React.useState<string | null>(null);

  const handleResultOpenChange = (open: boolean) => {
    if (!open) {
      setTemporaryPassword(null);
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

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || isPending}
        title={disabled ? disabledReason : undefined}
        aria-describedby={disabled && disabledReason ? reasonId : undefined}
        className={className}
        onClick={() => setConfirmOpen(true)}
      >
        <KeyIcon aria-hidden="true" data-icon="inline-start" />
        Reset password
      </Button>
      {disabled && disabledReason ? (
        <span id={reasonId} className="sr-only">
          {disabledReason}
        </span>
      ) : null}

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
            <ShieldWarningIcon aria-hidden="true" />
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
            <CopyButton
              value={temporaryPassword ?? ''}
              successMessage="Temporary password copied."
            />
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

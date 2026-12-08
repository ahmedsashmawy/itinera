'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { roleHomePath } from '@/lib/auth/safe-next';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .max(128, 'Password must be 128 characters or fewer.')
      .regex(/^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,}$/, 'Include at least one letter and one digit.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match.',
    path: ['confirmPassword'],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function ChangePasswordForm({ forcedByAdmin }: { forcedByAdmin: boolean }) {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [formError, setFormError] = React.useState<string | null>(null);
  const errorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (formError) {
      errorAlertRef.current?.focus();
    }
  }, [formError]);

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordValues) => {
    setFormError(null);
    try {
      await apiFetch<{ success: boolean }>('/api/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      const updated = await refreshUser();
      toast.success('Password updated. Other active sessions were signed out.');
      const home = updated ? roleHomePath(updated.role, updated.providerType) : '/profile';
      router.replace(home === '/' ? '/profile' : home);
      router.refresh();
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  const summaryErrors: FormErrorSummaryItem[] = [];
  if (form.formState.errors.currentPassword) {
    summaryErrors.push({ fieldId: 'cp-current', label: 'Current password' });
  }
  if (form.formState.errors.newPassword) {
    summaryErrors.push({ fieldId: 'cp-new', label: 'New password' });
  }
  if (form.formState.errors.confirmPassword) {
    summaryErrors.push({ fieldId: 'cp-confirm', label: 'Confirm new password' });
  }

  return (
    <Card className="w-full max-w-md animate-meridian-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Update password
        </h1>
        <CardDescription>
          Changing your password keeps your current session active and revokes all other sessions.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {forcedByAdmin && (
            <Alert variant="warning">
              <AlertTitle>Temporary password active</AlertTitle>
              <AlertDescription>
                An administrator set or reset your password. Choose a personal password before
                continuing.
              </AlertDescription>
            </Alert>
          )}

          {formError && (
            <Alert
              ref={errorAlertRef}
              tabIndex={-1}
              variant="destructive"
              className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
            >
              <AlertTitle>Could not change password</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cp-current">Current password</Label>
            <PasswordInput
              id="cp-current"
              autoComplete="current-password"
              aria-invalid={Boolean(form.formState.errors.currentPassword)}
              aria-describedby={
                form.formState.errors.currentPassword ? 'cp-current-error' : undefined
              }
              {...form.register('currentPassword')}
            />
            {form.formState.errors.currentPassword && (
              <p id="cp-current-error" className="text-xs text-status-danger">
                {form.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cp-new">New password</Label>
            <PasswordInput
              id="cp-new"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.newPassword)}
              aria-describedby={
                form.formState.errors.newPassword ? 'cp-new-hint cp-new-error' : 'cp-new-hint'
              }
              {...form.register('newPassword')}
            />
            <p id="cp-new-hint" className="text-xs text-muted-foreground">
              At least 8 characters with at least one letter and one digit.
            </p>
            {form.formState.errors.newPassword && (
              <p id="cp-new-error" className="text-xs text-status-danger">
                {form.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cp-confirm">Confirm new password</Label>
            <PasswordInput
              id="cp-confirm"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.confirmPassword)}
              aria-describedby={
                form.formState.errors.confirmPassword ? 'cp-confirm-error' : undefined
              }
              {...form.register('confirmPassword')}
            />
            {form.formState.errors.confirmPassword && (
              <p id="cp-confirm-error" className="text-xs text-status-danger">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={form.formState.isSubmitting} className="mt-1 w-full">
            {form.formState.isSubmitting ? 'Updating…' : 'Save new password'}
          </Button>
        </CardContent>
      </form>
    </Card>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

const resetSchema = z
  .object({
    token: z.string().trim().min(16, 'Enter a valid reset token.'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be 128 characters or fewer.')
      .regex(/^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,}$/, 'Include at least one letter and one digit.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

type ResetValues = z.infer<typeof resetSchema>;

export function ResetPasswordForm({ initialToken }: { initialToken?: string }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const errorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (formError) {
      errorAlertRef.current?.focus();
    }
  }, [formError]);

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: {
      token: initialToken ?? '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetValues) => {
    setFormError(null);
    try {
      await apiFetch<{ reset: boolean }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token: values.token,
          newPassword: values.newPassword,
        }),
      });
      toast.success('Password updated. Sign in with your new credentials.');
      router.push('/login');
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  const tokenValue = useWatch({ control: form.control, name: 'token' });
  const tokenMissing = !initialToken && !tokenValue?.trim();

  const summaryErrors: FormErrorSummaryItem[] = [];
  if (!initialToken && form.formState.errors.token) {
    summaryErrors.push({ fieldId: 'rp-token', label: 'Reset token' });
  }
  if (form.formState.errors.newPassword) {
    summaryErrors.push({ fieldId: 'rp-new', label: 'New password' });
  }
  if (form.formState.errors.confirmPassword) {
    summaryErrors.push({ fieldId: 'rp-confirm', label: 'Confirm new password' });
  }

  return (
    <Card className="w-full max-w-md animate-itinera-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Choose a new password
        </h1>
        <CardDescription>
          Completing a password reset revokes all active sessions across devices.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {!initialToken && (
            <Alert variant="warning">
              <AlertTitle>Reset token required</AlertTitle>
              <AlertDescription>
                Open the link from your email or paste your single-use token below.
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
              <AlertTitle>Could not reset password</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {!initialToken && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rp-token">Reset token</Label>
              <Input
                id="rp-token"
                className="min-h-11"
                aria-invalid={Boolean(form.formState.errors.token)}
                aria-describedby={form.formState.errors.token ? 'rp-token-error' : undefined}
                {...form.register('token')}
              />
              {form.formState.errors.token && (
                <p id="rp-token-error" className="text-xs text-status-danger">
                  {form.formState.errors.token.message}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rp-new">New password</Label>
            <PasswordInput
              id="rp-new"
              className="min-h-11"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.newPassword)}
              aria-describedby={
                form.formState.errors.newPassword ? 'rp-new-hint rp-new-error' : 'rp-new-hint'
              }
              {...form.register('newPassword')}
            />
            <p id="rp-new-hint" className="text-xs text-muted-foreground">
              At least 8 characters with at least one letter and one digit.
            </p>
            {form.formState.errors.newPassword && (
              <p id="rp-new-error" className="text-xs text-status-danger">
                {form.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rp-confirm">Confirm new password</Label>
            <PasswordInput
              id="rp-confirm"
              className="min-h-11"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.confirmPassword)}
              aria-describedby={form.formState.errors.confirmPassword ? 'rp-confirm-error' : undefined}
              {...form.register('confirmPassword')}
            />
            {form.formState.errors.confirmPassword && (
              <p id="rp-confirm-error" className="text-xs text-status-danger">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={form.formState.isSubmitting || tokenMissing}
            aria-describedby={tokenMissing ? 'rp-submit-hint' : undefined}
            className="min-h-11 w-full"
          >
            {form.formState.isSubmitting ? 'Saving…' : 'Update password'}
          </Button>
          {tokenMissing ? (
            <p id="rp-submit-hint" className="text-xs text-muted-foreground">
              Enter your single-use reset token to continue.
            </p>
          ) : null}
        </CardContent>
      </form>
      <CardFooter className="justify-center text-xs text-muted-foreground">
        <Link href="/login" className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

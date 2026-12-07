'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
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

  return (
    <Card className="w-full max-w-md animate-meridian-in">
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
            <Alert variant="destructive">
              <AlertTitle>Could not reset password</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          {!initialToken && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rp-token">Reset token</Label>
              <Input
                id="rp-token"
                aria-invalid={Boolean(form.formState.errors.token)}
                {...form.register('token')}
              />
              {form.formState.errors.token && (
                <p className="text-xs text-destructive">{form.formState.errors.token.message}</p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rp-new">New password</Label>
            <Input
              id="rp-new"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.newPassword)}
              {...form.register('newPassword')}
            />
            {form.formState.errors.newPassword && (
              <p className="text-xs text-destructive">{form.formState.errors.newPassword.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rp-confirm">Confirm new password</Label>
            <Input
              id="rp-confirm"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.confirmPassword)}
              {...form.register('confirmPassword')}
            />
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={form.formState.isSubmitting} className="w-full">
            {form.formState.isSubmitting ? 'Saving...' : 'Update password'}
          </Button>
        </CardContent>
      </form>
      <CardFooter className="justify-center text-xs text-muted-foreground">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

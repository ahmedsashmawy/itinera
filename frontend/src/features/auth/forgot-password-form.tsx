'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const errorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (formError) {
      errorAlertRef.current?.focus();
    }
  }, [formError]);

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotValues) => {
    setFormError(null);
    try {
      await apiFetch<{ sent: boolean }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSubmitted(true);
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  return (
    <Card className="w-full max-w-md animate-itinera-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Reset your password
        </h1>
        <CardDescription>
          Enter your account email and we will send a single-use reset link if the account exists.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {submitted ? (
          <Alert variant="success" role="status">
            <AlertTitle>Check your inbox</AlertTitle>
            <AlertDescription>
              If an account matches that address, a password reset link is on its way. Any older
              reset links are now superseded.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {formError && (
              <Alert
                ref={errorAlertRef}
                tabIndex={-1}
                variant="destructive"
                className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
              >
                <AlertTitle>Request failed</AlertTitle>
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fp-email">Email</Label>
              <Input
                id="fp-email"
                className="min-h-11"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={Boolean(form.formState.errors.email)}
                aria-describedby={form.formState.errors.email ? 'fp-email-error' : undefined}
                {...form.register('email')}
              />
              {form.formState.errors.email && (
                <p id="fp-email-error" className="text-xs text-status-danger">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
            <Button type="submit" disabled={form.formState.isSubmitting} className="min-h-11 w-full">
              {form.formState.isSubmitting ? 'Sending link…' : 'Send reset link'}
            </Button>
          </form>
        )}
      </CardContent>
      <CardFooter className="justify-center text-xs text-muted-foreground">
        <Link href="/login" className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

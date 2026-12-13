'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import type { UserProfile } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { sanitizeNextPath } from '@/lib/auth/safe-next';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100, 'Name must be 100 characters or fewer.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(/^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,}$/, 'Include at least one letter and one digit.'),
  consentAccepted: z.boolean().refine((checked) => checked, {
    message: 'You must accept the terms and privacy policy.',
  }),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterForm({ nextUrl }: { nextUrl?: string }) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [formError, setFormError] = React.useState<string | null>(null);
  const errorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (formError) {
      errorAlertRef.current?.focus();
    }
  }, [formError]);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      consentAccepted: false,
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    try {
      const profile = await apiFetch<UserProfile>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setUser(profile);
      toast.success(
        profile.emailVerifiedAt
          ? 'Welcome to Itinera!'
          : 'Account created. Check your inbox for the verification link.',
      );
      const destination =
        nextUrl && profile.emailVerifiedAt ? sanitizeNextPath(nextUrl, '/profile') : '/profile';
      router.push(destination);
      router.refresh();
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  const summaryErrors: FormErrorSummaryItem[] = [];
  if (form.formState.errors.name) {
    summaryErrors.push({ fieldId: 'register-name', label: 'Full name' });
  }
  if (form.formState.errors.email) {
    summaryErrors.push({ fieldId: 'register-email', label: 'Email' });
  }
  if (form.formState.errors.password) {
    summaryErrors.push({ fieldId: 'register-password', label: 'Password' });
  }
  if (form.formState.errors.consentAccepted) {
    summaryErrors.push({ fieldId: 'register-consent', label: 'Terms and privacy consent' });
  }

  return (
    <Card className="w-full max-w-md animate-itinera-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Create your account
        </h1>
        <CardDescription>
          Book flights and stays, track trips, and publish stories across Itinera.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {formError && (
            <Alert
              ref={errorAlertRef}
              tabIndex={-1}
              variant="destructive"
              className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
            >
              <AlertTitle>Could not create account</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-name">Full name</Label>
            <Input
              id="register-name"
              className="min-h-11"
              autoComplete="name"
              placeholder="Alex Morgan"
              aria-invalid={Boolean(form.formState.errors.name)}
              aria-describedby={form.formState.errors.name ? 'register-name-error' : undefined}
              {...form.register('name')}
            />
            {form.formState.errors.name && (
              <p id="register-name-error" className="text-xs text-status-danger">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-email">Email</Label>
            <Input
              id="register-email"
              className="min-h-11"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(form.formState.errors.email)}
              aria-describedby={form.formState.errors.email ? 'register-email-error' : undefined}
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <p id="register-email-error" className="text-xs text-status-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-password">Password</Label>
            <PasswordInput
              id="register-password"
              className="min-h-11"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              aria-describedby={
                form.formState.errors.password
                  ? 'register-password-hint register-password-error'
                  : 'register-password-hint'
              }
              {...form.register('password')}
            />
            <p id="register-password-hint" className="text-xs text-muted-foreground">
              At least 8 characters with at least one letter and one digit.
            </p>
            {form.formState.errors.password && (
              <p id="register-password-error" className="text-xs text-status-danger">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-center gap-2.5">
              <Controller
                control={form.control}
                name="consentAccepted"
                render={({ field }) => (
                  <Checkbox
                    ref={field.ref}
                    id="register-consent"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    aria-labelledby="register-consent-label"
                    aria-invalid={Boolean(form.formState.errors.consentAccepted)}
                    aria-describedby={
                      form.formState.errors.consentAccepted ? 'register-consent-error' : undefined
                    }
                    className="size-11 -ml-1 -mt-0.5"
                  />
                )}
              />
              <Label
                id="register-consent-label"
                htmlFor="register-consent"
                className="text-xs font-normal leading-relaxed text-muted-foreground"
              >
                I agree to the Itinera terms for booking and account processing.
              </Label>
            </div>
            <p className="pl-[3.25rem] text-xs text-muted-foreground sm:pl-8">
                Read the{" "}
                <Link
                  href="/terms"
                  className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Terms of Service
                </Link>{" "}
                and the{" "}
                <Link
                  href="/privacy"
                  className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            {form.formState.errors.consentAccepted && (
              <p id="register-consent-error" className="text-xs text-status-danger">
                {form.formState.errors.consentAccepted.message}
              </p>
            )}
          </div>

          <Button type="submit" variant="accent" disabled={form.formState.isSubmitting} className="mt-1 min-h-11 w-full">
            {form.formState.isSubmitting ? 'Creating account…' : 'Create account'}
          </Button>
        </CardContent>
      </form>
      <CardFooter className="justify-center gap-1.5 text-xs text-muted-foreground">
        <span>Already have an account?</span>
        <Link
          href={nextUrl ? `/login?next=${encodeURIComponent(nextUrl)}` : '/login'}
          className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

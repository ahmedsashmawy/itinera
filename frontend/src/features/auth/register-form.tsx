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
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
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
          ? 'Welcome to Meridian!'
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

  return (
    <Card className="w-full max-w-md animate-meridian-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Create your account
        </h1>
        <CardDescription>
          Book flights and stays, track trips, and publish stories across Meridian.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Could not create account</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-name">Full name</Label>
            <Input
              id="register-name"
              autoComplete="name"
              placeholder="Nour Hassan"
              aria-invalid={Boolean(form.formState.errors.name)}
              {...form.register('name')}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-email">Email</Label>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="nour@example.com"
              aria-invalid={Boolean(form.formState.errors.email)}
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="register-password">Password</Label>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register('password')}
            />
            <p className="text-xs text-muted-foreground">
              At least 8 characters with at least one letter and one digit.
            </p>
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex items-start gap-2.5">
              <Controller
                control={form.control}
                name="consentAccepted"
                render={({ field }) => (
                  <Checkbox
                    id="register-consent"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    aria-invalid={Boolean(form.formState.errors.consentAccepted)}
                    className="mt-0.5"
                  />
                )}
              />
              <Label htmlFor="register-consent" className="text-xs font-normal leading-relaxed text-muted-foreground">
                I agree to the Meridian Terms of Service and Privacy Policy for booking and account processing.
              </Label>
            </div>
            {form.formState.errors.consentAccepted && (
              <p className="text-xs text-destructive">
                {form.formState.errors.consentAccepted.message}
              </p>
            )}
          </div>

          <Button type="submit" variant="accent" disabled={form.formState.isSubmitting} className="mt-1 w-full">
            {form.formState.isSubmitting ? 'Creating account...' : 'Create account'}
          </Button>
        </CardContent>
      </form>
      <CardFooter className="justify-center text-xs text-muted-foreground">
        <span>Already have an account?</span>
        <Link
          href={nextUrl ? `/login?next=${encodeURIComponent(nextUrl)}` : '/login'}
          className="font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}

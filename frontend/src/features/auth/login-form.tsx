'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type UserProfile } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { roleHomePath, sanitizeNextPath } from '@/lib/auth/safe-next';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm({ nextUrl }: { nextUrl?: string }) {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [bannerError, setBannerError] = React.useState<{ title: string; message: string } | null>(
    null,
  );
  const errorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (bannerError) {
      errorAlertRef.current?.focus();
    }
  }, [bannerError]);

  React.useEffect(() => {
    if (!user) return;
    if (user.mustChangePassword) {
      router.replace('/change-password');
      return;
    }
    const fallback = roleHomePath(user.role, user.providerType);
    const destination = nextUrl ? sanitizeNextPath(nextUrl, fallback) : fallback;
    router.replace(destination);
  }, [nextUrl, router, user]);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginValues) => {
    setBannerError(null);
    try {
      const profile = await apiFetch<UserProfile>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setUser(profile);
      toast.success(`Welcome back, ${profile.name}`);

      if (profile.mustChangePassword) {
        router.replace('/change-password');
        router.refresh();
        return;
      }

      const fallback = roleHomePath(profile.role, profile.providerType);
      const destination = nextUrl ? sanitizeNextPath(nextUrl, fallback) : fallback;
      router.push(destination);
      router.refresh();
    } catch (error) {
      const msg = applyApiErrors(form, error);
      if (error instanceof ApiRequestError) {
        const title =
          error.code === 'ACCOUNT_LOCKED'
            ? 'Account temporarily locked'
            : error.code === 'ACCOUNT_SUSPENDED'
              ? 'Account suspended'
              : 'Sign in failed';
        setBannerError({ title, message: msg });
      } else {
        setBannerError({ title: 'Sign in failed', message: msg });
      }
    }
  };

  return (
    <Card className="w-full max-w-md animate-itinera-in">
      <CardHeader>
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight">
          Sign in to Itinera
        </h1>
        <CardDescription>
          Access your flight and hotel bookings, saved itineraries, and traveler stories.
        </CardDescription>
      </CardHeader>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <CardContent className="flex flex-col gap-4">
          {bannerError && (
            <Alert
              ref={errorAlertRef}
              tabIndex={-1}
              variant="destructive"
              className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
            >
              <AlertTitle>{bannerError.title}</AlertTitle>
              <AlertDescription>{bannerError.message}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              className="min-h-11"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(form.formState.errors.email)}
              aria-describedby={form.formState.errors.email ? 'login-email-error' : undefined}
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <p id="login-email-error" className="text-xs text-status-danger">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-password">Password</Label>
            <PasswordInput
              id="login-password"
              className="min-h-11"
              autoComplete="current-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              aria-describedby={form.formState.errors.password ? 'login-password-error' : undefined}
              {...form.register('password')}
            />
            {form.formState.errors.password && (
              <p id="login-password-error" className="text-xs text-status-danger">
                {form.formState.errors.password.message}
              </p>
            )}
            <Link
              href="/forgot-password"
              className="inline-flex min-h-11 min-w-11 items-center self-end text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="mt-1 min-h-11 w-full"
          >
            {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </CardContent>
      </form>
      <CardFooter className="justify-center gap-1.5 text-xs text-muted-foreground">
        <span>New to Itinera?</span>
        <Link
          href={nextUrl ? `/register?next=${encodeURIComponent(nextUrl)}` : '/register'}
          className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}

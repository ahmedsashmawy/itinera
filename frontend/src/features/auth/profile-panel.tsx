'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { CheckCircleIcon, KeyIcon, ShieldWarningIcon } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type CurrencyRow, type UserProfile } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { deactivateAccount } from './deactivate-account-action';
import { ResendVerificationButton } from './resend-verification-button';

const profileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(100, 'Name must be 100 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || /^\+?[0-9\s\-()]{7,20}$/.test(val),
      'Enter a valid phone number (7-20 digits) or leave blank.',
    ),
  preferredCurrency: z.string().trim().length(3, 'Select a 3-letter currency code.'),
});

type ProfileValues = z.infer<typeof profileSchema>;

export function ProfilePanel({
  initialProfile,
  currencies,
}: {
  initialProfile: UserProfile;
  currencies: CurrencyRow[];
}) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [profile, setProfile] = React.useState(initialProfile);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deactivateOpen, setDeactivateOpen] = React.useState(false);
  const [deactivating, setDeactivating] = React.useState(false);
  const [deactivateError, setDeactivateError] = React.useState<string | null>(null);
  const errorAlertRef = React.useRef<HTMLDivElement>(null);
  const deactivateErrorAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (formError) {
      errorAlertRef.current?.focus();
    }
  }, [formError]);

  React.useEffect(() => {
    if (deactivateError) {
      deactivateErrorAlertRef.current?.focus();
    }
  }, [deactivateError]);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    defaultValues: {
      name: initialProfile.name,
      phone: initialProfile.phone ?? '',
      preferredCurrency: initialProfile.preferredCurrency,
    },
  });

  const currencyList = React.useMemo(() => {
    if (currencies.some((c) => c.code === profile.preferredCurrency)) return currencies;
    return [{ code: profile.preferredCurrency, exponent: 2 }, ...currencies];
  }, [currencies, profile.preferredCurrency]);

  const onSave = async (values: ProfileValues) => {
    setFormError(null);
    try {
      const updated = await apiFetch<UserProfile>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: values.name,
          phone: values.phone === '' ? null : values.phone,
          preferredCurrency: values.preferredCurrency,
        }),
      });
      setProfile(updated);
      setUser(updated);
      toast.success('Profile preferences updated.');
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  const handleDeactivate = async () => {
    setDeactivating(true);
    setDeactivateError(null);
    try {
      // Refreshes an expired access cookie first, so the server action below
      // runs with a live session.
      await apiFetch<UserProfile>('/api/users/me');
      const result = await deactivateAccount();
      if (!result.ok) {
        setDeactivateOpen(false);
        setDeactivateError(result.message);
        return;
      }
      setUser(null);
      setDeactivateOpen(false);
      toast.success('Your account has been deactivated.');
      router.replace('/');
      router.refresh();
    } catch (error) {
      setDeactivateOpen(false);
      if (error instanceof ApiRequestError) {
        setDeactivateError(error.message);
      } else {
        setDeactivateError('Could not deactivate your account right now.');
      }
    } finally {
      setDeactivating(false);
    }
  };

  const summaryErrors: FormErrorSummaryItem[] = [];
  if (form.formState.errors.name) {
    summaryErrors.push({ fieldId: 'prof-name', label: 'Display name' });
  }
  if (form.formState.errors.phone) {
    summaryErrors.push({ fieldId: 'prof-phone', label: 'Phone' });
  }
  if (form.formState.errors.preferredCurrency) {
    summaryErrors.push({ fieldId: 'prof-currency', label: 'Preferred currency' });
  }

  return (
    <div className="flex flex-col gap-6">
      {!profile.emailVerifiedAt && (
        <Alert variant="warning">
          <ShieldWarningIcon aria-hidden="true" weight="duotone" />
          <AlertTitle>Verify your email before booking</AlertTitle>
          <AlertDescription className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Confirm <span className="font-medium text-foreground">{profile.email}</span> so flight and
              hotel holds can be created.
            </span>
            <ResendVerificationButton email={profile.email} />
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle as="h2">Personal details & currency</CardTitle>
              <Badge variant={profile.emailVerifiedAt ? 'confirmed' : 'pending'}>
                {profile.emailVerifiedAt ? (
                  <>
                    <CheckCircleIcon aria-hidden="true" weight="fill" className="size-3.5" />
                    Verified email
                  </>
                ) : (
                  'Unverified email'
                )}
              </Badge>
            </div>
            <CardDescription>
              Updates to your display currency drive itinerary budget conversions across Meridian.
            </CardDescription>
          </CardHeader>
          <form onSubmit={form.handleSubmit(onSave)} noValidate>
            <CardContent className="flex flex-col gap-4">
              {formError && (
                <Alert
                  ref={errorAlertRef}
                  tabIndex={-1}
                  variant="destructive"
                  className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                >
                  <AlertTitle>Save failed</AlertTitle>
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <FormErrorSummary
                errors={summaryErrors}
                submitCount={form.formState.submitCount}
                headingAs="h3"
              />

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prof-email">Email</Label>
                <Input id="prof-email" value={profile.email} disabled />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prof-name">Display name</Label>
                <Input
                  id="prof-name"
                  aria-invalid={Boolean(form.formState.errors.name)}
                  aria-describedby={form.formState.errors.name ? 'prof-name-error' : undefined}
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p id="prof-name-error" className="text-xs text-status-danger">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="prof-phone">Phone (optional)</Label>
                  <Input
                    id="prof-phone"
                    placeholder="+201234567890"
                    aria-invalid={Boolean(form.formState.errors.phone)}
                    aria-describedby={form.formState.errors.phone ? 'prof-phone-error' : undefined}
                    {...form.register('phone')}
                  />
                  {form.formState.errors.phone && (
                    <p id="prof-phone-error" className="text-xs text-status-danger">
                      {form.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="prof-currency">Preferred currency</Label>
                  <Controller
                    control={form.control}
                    name="preferredCurrency"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          ref={field.ref}
                          id="prof-currency"
                          aria-label="Preferred currency"
                          aria-invalid={Boolean(form.formState.errors.preferredCurrency)}
                          aria-describedby={
                            form.formState.errors.preferredCurrency
                              ? 'prof-currency-error'
                              : undefined
                          }
                        >
                          <SelectValue placeholder="Currency" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {currencyList.map((currency) => (
                              <SelectItem key={currency.code} value={currency.code}>
                                <span className="font-mono">{currency.code}</span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.preferredCurrency && (
                    <p id="prof-currency-error" className="text-xs text-status-danger">
                      {form.formState.errors.preferredCurrency.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? 'Saving…' : 'Save changes'}
                </Button>
                <Button asChild variant="outline">
                  <Link href="/change-password">
                    <KeyIcon aria-hidden="true" data-icon="inline-start" />
                    Change password
                  </Link>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle as="h2" className="text-lg">Account standing</CardTitle>
              <CardDescription>
                Role, active provider scope, and session security controls.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium capitalize text-foreground">{profile.role}</span>
              </div>
              {profile.providerType && (
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <span className="text-muted-foreground">Assigned provider</span>
                  <span className="font-medium capitalize text-foreground">
                    {profile.providerType}{' '}
                    <span className="font-mono text-xs text-muted-foreground">
                      ({profile.providerId})
                    </span>
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Platform settlement</span>
                <span className="font-mono text-xs text-muted-foreground">USD</span>
              </div>
            </CardContent>
          </Card>

          {profile.role === 'user' && (
            <Card className="border-status-danger-border">
              <CardHeader>
                <CardTitle as="h2" className="text-lg text-status-danger">Deactivate account</CardTitle>
                <CardDescription>
                  Deactivating revokes every active session and removes profile access. Blocked if
                  you hold upcoming confirmed flights or hotel stays.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {deactivateError && (
                  <Alert
                    ref={deactivateErrorAlertRef}
                    tabIndex={-1}
                    variant="destructive"
                    className="focus:outline-2 focus:outline-offset-2 focus:outline-ring"
                  >
                    <AlertTitle>Cannot deactivate yet</AlertTitle>
                    <AlertDescription>{deactivateError}</AlertDescription>
                  </Alert>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setDeactivateOpen(true)}
                  className="w-fit"
                >
                  Deactivate my account
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deactivateOpen}
        onOpenChange={setDeactivateOpen}
        title="Deactivate your Meridian account?"
        description="Your active sessions will close immediately. Existing published comments render as Deleted user, and deactivation is blocked if you have upcoming confirmed bookings."
        confirmLabel="Yes, deactivate account"
        cancelLabel="Cancel"
        isPending={deactivating}
        onConfirm={handleDeactivate}
      />
    </div>
  );
}

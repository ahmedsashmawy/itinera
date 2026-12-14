'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { isValidPhoneNumber } from 'react-phone-number-input';
import { toast } from 'sonner';
import {
  CircleCheck as CheckCircleIcon,
  KeyRound as KeyIcon,
  ShieldAlert as ShieldWarningIcon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError, type CurrencyRow, type UserProfile } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneField } from '@/components/pickers/phone-field';
import { CurrencySelect } from '@/components/shared/reference-selects';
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
      (val) => val === '' || isValidPhoneNumber(val),
      'Enter a valid phone number or leave blank.',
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
          <ShieldWarningIcon aria-hidden="true" />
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
                    <CheckCircleIcon aria-hidden="true" fill="currentColor" className="size-3.5" />
                    Verified email
                  </>
                ) : (
                  'Unverified email'
                )}
              </Badge>
            </div>
            <CardDescription>
              Your display currency sets the currency used for itinerary budgets.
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
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Controller
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <PhoneField
                        label="Phone (optional)"
                        id="prof-phone"
                        name={field.name}
                        value={field.value || undefined}
                        onChange={(value) => field.onChange(value ?? '')}
                        invalid={Boolean(form.formState.errors.phone)}
                        error={form.formState.errors.phone?.message}
                      />
                    )}
                  />
                </div>

                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-sm font-medium text-foreground">Preferred currency</span>
                  <Controller
                    control={form.control}
                    name="preferredCurrency"
                    render={({ field }) => (
                      <CurrencySelect
                        value={field.value}
                        onChange={field.onChange}
                        initialCurrencies={currencyList}
                        ariaLabel="Preferred currency"
                        placeholder="Currency"
                        className={
                          form.formState.errors.preferredCurrency
                            ? 'border-status-danger ring-1 ring-status-danger'
                            : undefined
                        }
                      />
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
                Your role and assigned provider.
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
                <span className="font-mono text-xs text-muted-foreground">{PLATFORM_CURRENCY}</span>
              </div>
            </CardContent>
          </Card>

          {profile.role === 'user' && (
            <Card className="border-status-danger-border">
              <CardHeader>
                <CardTitle as="h2" className="text-lg text-status-danger">Deactivate account</CardTitle>
                <CardDescription>
                  Deactivating revokes every active session and removes profile access.
                  Deactivation is blocked while you have upcoming confirmed flights or hotel stays.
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
        title="Deactivate your Itinera account?"
        description="Your active sessions will close immediately. Existing published comments render as Deleted user, and deactivation is blocked if you have upcoming confirmed bookings."
        confirmLabel="Yes, deactivate account"
        cancelLabel="Cancel"
        requireHold
        isPending={deactivating}
        onConfirm={handleDeactivate}
      />
    </div>
  );
}

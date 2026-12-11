'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { UserPlusIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CopyButton } from '@/components/shared/copy-button';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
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
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { fetchAllPages } from '@/components/shared/reference-selects';
import type { ProviderListItem } from './types';

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,}$/;

const moderatorSchema = z.object({
  name: z.string().trim().min(1, 'Enter the moderator name.').max(100, 'Keep the name under 100 characters.'),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z
    .string()
    .min(1, 'Set a temporary password.')
    .max(128, 'Keep the password under 128 characters.')
    .regex(
      PASSWORD_PATTERN,
      'Password must be at least 8 characters and include a letter and a digit.',
    ),
  providerType: z.enum(['airline', 'hotel']),
  providerId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Choose an existing provider.'),
});

type ModeratorFormValues = z.infer<typeof moderatorSchema>;

interface CreatedModerator {
  name: string;
  email: string;
  temporaryPassword: string;
}

const ERROR_FIELDS: Array<{ key: keyof ModeratorFormValues; label: string }> = [
  { key: 'name', label: 'name' },
  { key: 'email', label: 'email' },
  { key: 'password', label: 'temporary password' },
  { key: 'providerType', label: 'provider type' },
  { key: 'providerId', label: 'provider' },
];

/** ACC-13: create a moderator bound to exactly one existing airline or hotel. */
export function ModeratorCreateForm() {
  const form = useForm<ModeratorFormValues>({
    resolver: zodResolver(moderatorSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      providerType: 'airline',
      providerId: '',
    },
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<CreatedModerator | null>(null);

  const {
    data: providers = [],
    isLoading: providersLoading,
    isError: providersError,
    refetch,
  } = useQuery<ProviderListItem[]>({
    queryKey: ['admin', 'providers', 'all'],
    // ACC-13 / P2 §8: a moderator may only bind to an active provider.
    queryFn: () => fetchAllPages<ProviderListItem>('/api/admin/providers?isActive=true'),
    staleTime: 60_000,
  });

  const providerType = useWatch({ control: form.control, name: 'providerType' });
  const matchingProviders = React.useMemo(
    () => providers.filter((provider) => provider.type === providerType),
    [providers, providerType],
  );

  const createModerator = useMutation({
    mutationFn: (values: ModeratorFormValues) =>
      apiFetch('/api/admin/moderators', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          password: values.password,
          role: 'moderator',
          providerType: values.providerType,
          providerId: values.providerId,
        }),
      }),
    onSuccess: (_result, values) => {
      setCreated({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        temporaryPassword: values.password,
      });
      setFormError(null);
      form.reset();
      void refetch();
      toast.success(`Moderator account created for ${values.name.trim()}.`);
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.code === 'DUPLICATE') {
        const message = 'An account with that email already exists.';
        form.setError('email', { type: 'server', message });
        setFormError(message);
        return;
      }
      setFormError(applyApiErrors(form, error));
      toast.error(
        error instanceof Error ? error.message : 'Could not create the moderator. Try again.',
      );
    },
  });

  const summaryErrors = ERROR_FIELDS.filter(
    ({ key }) => Boolean(form.formState.errors[key]),
  ).map(({ key, label }) => ({ fieldId: `moderator-${key}`, label }));

  return (
    <>
      <form
        onSubmit={form.handleSubmit((values) => createModerator.mutate(values))}
        className="flex max-w-2xl flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6"
        noValidate
      >
        <div className="flex flex-col gap-1.5">
          <h2 className="font-display text-xl font-semibold text-foreground">New moderator</h2>
          <p className="text-sm text-muted-foreground">
            Bind one person to one existing airline or hotel. They must change the temporary
            password on first sign-in.
          </p>
        </div>

        <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="moderator-name">Full name</Label>
            <Input
              id="moderator-name"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.name)}
              {...form.register('name')}
            />
            {form.formState.errors.name ? (
              <p role="alert" className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="moderator-email">Email</Label>
            <Input
              id="moderator-email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(form.formState.errors.email)}
              {...form.register('email')}
            />
            {form.formState.errors.email ? (
              <p role="alert" className="text-xs text-destructive">
                {form.formState.errors.email.message}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="moderator-password">Temporary password</Label>
            <PasswordInput
              id="moderator-password"
              autoComplete="new-password"
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register('password')}
            />
            <p className="text-xs text-muted-foreground">At least 8 characters, one letter and one digit.</p>
            {form.formState.errors.password ? (
              <p role="alert" className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="moderator-providerType">Provider type</Label>
            <Controller
              control={form.control}
              name="providerType"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    // A provider from the old type is never valid for the new one.
                    form.setValue('providerId', '');
                  }}
                >
                  <SelectTrigger
                    id="moderator-providerType"
                    aria-invalid={Boolean(form.formState.errors.providerType)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="airline">Airline</SelectItem>
                    <SelectItem value="hotel">Hotel</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {form.formState.errors.providerType ? (
              <p role="alert" className="text-xs text-destructive">
                {form.formState.errors.providerType.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="moderator-providerId">Assigned provider</Label>
          <Controller
            control={form.control}
            name="providerId"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={providersLoading || providersError}
              >
                <SelectTrigger
                  id="moderator-providerId"
                  aria-invalid={Boolean(form.formState.errors.providerId)}
                >
                  <SelectValue
                    placeholder={
                      providersLoading
                        ? 'Loading providers…'
                        : providersError
                          ? 'Providers unavailable'
                          : `Select a ${providerType}…`
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {matchingProviders.length > 0 ? (
                    matchingProviders.map((provider) => (
                      <SelectItem key={provider.id} value={provider.id}>
                        {provider.name}
                        {provider.code ? ` · ${provider.code}` : ''}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="__none__" disabled>
                      {providersLoading
                        ? 'Loading providers…'
                        : providersError
                          ? 'Providers unavailable'
                          : `No ${providerType} providers`}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            )}
          />
          {form.formState.errors.providerId ? (
            <p role="alert" className="text-xs text-destructive">
              {form.formState.errors.providerId.message}
            </p>
          ) : null}
        </div>

        {providersError ? (
          <Alert variant="destructive">
            <WarningCircleIcon aria-hidden="true" weight="duotone" />
            <AlertTitle>Providers unavailable</AlertTitle>
            <AlertDescription>
              We could not load the active providers. Retry before creating a moderator.
            </AlertDescription>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void refetch();
              }}
            >
              Retry
            </Button>
          </Alert>
        ) : null}

        {formError ? (
          <Alert variant="destructive">
            <WarningCircleIcon aria-hidden="true" weight="duotone" />
            <AlertTitle>Could not create moderator</AlertTitle>
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={createModerator.isPending || providersLoading}>
            <UserPlusIcon aria-hidden="true" data-icon="inline-start" />
            {createModerator.isPending ? 'Creating…' : 'Create moderator'}
          </Button>
          <Button type="button" variant="outline" onClick={() => form.reset()}>
            Clear form
          </Button>
        </div>
      </form>

      <Dialog
        open={created !== null}
        onOpenChange={(open) => {
          if (!open) setCreated(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password ready</DialogTitle>
            <DialogDescription>
              Share these credentials securely with {created?.name ?? 'the moderator'}. This
              password is shown once and must be changed on first sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="moderator-created-email">Email</Label>
            <Input
              id="moderator-created-email"
              readOnly
              value={created?.email ?? ''}
              className="text-muted-foreground"
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="moderator-created-password">Password</Label>
            <div className="flex items-center gap-2">
              <Input
                id="moderator-created-password"
                readOnly
                value={created?.temporaryPassword ?? ''}
                className="font-mono tracking-wider"
                onFocus={(event) => event.currentTarget.select()}
              />
              <CopyButton
                value={created?.temporaryPassword ?? ''}
                successMessage="Temporary password copied."
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setCreated(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

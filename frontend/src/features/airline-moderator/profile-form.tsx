'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import type { AirlineProfile } from './types';

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter the airline name.')
    .max(120, 'Keep the name to 120 characters or fewer.'),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2,4}$/, 'Use two to four letters, for example MS.'),
});

type ProfileValues = z.infer<typeof profileSchema>;

const SUMMARY_FIELDS = [
  { field: 'name' as const, fieldId: 'airline-profile-name', label: 'Airline name' },
  { field: 'code' as const, fieldId: 'airline-profile-code', label: 'IATA code' },
];

/** FLT-01: the owning moderator edits the airline name and IATA code. */
export function AirlineProfileForm({ airline }: { airline: AirlineProfile }) {
  const router = useRouter();
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    defaultValues: { name: airline.name, code: airline.code },
  });

  React.useEffect(() => {
    form.reset({ name: airline.name, code: airline.code });
  }, [airline.name, airline.code, form]);

  React.useEffect(() => {
    if (bannerError) bannerRef.current?.focus();
  }, [bannerError]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;
  const summaryErrors = SUMMARY_FIELDS.flatMap((entry) =>
    errors[entry.field]?.message
      ? [{ fieldId: entry.fieldId, label: entry.label }]
      : [],
  );

  const onSubmit = async (values: ProfileValues) => {
    setBannerError(null);
    try {
      await apiFetch(`/api/airlines/${airline.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: values.name.trim(),
          code: values.code.trim().toUpperCase(),
        }),
      });
      toast.success('Airline profile updated.');
      router.refresh();
    } catch (error) {
      const message = applyApiErrors(form, error);
      setBannerError(message);
      toast.error(message);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Airline profile</CardTitle>
        <CardDescription>
          Travelers see this name and code on every flight and booking.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {bannerError ? (
            <Alert ref={bannerRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Profile was not updated</AlertTitle>
              <AlertDescription>{bannerError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="airline-profile-name">Airline name</Label>
            <Input
              id="airline-profile-name"
              autoComplete="organization"
              placeholder="EgyptAir"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'airline-profile-name-error' : undefined}
              {...form.register('name')}
            />
            {errors.name ? (
              <p id="airline-profile-name-error" className="text-xs text-status-danger">
                {errors.name.message}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="airline-profile-code">IATA code</Label>
            <Input
              id="airline-profile-code"
              className="font-mono uppercase"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={4}
              placeholder="MS"
              aria-invalid={Boolean(errors.code)}
              aria-describedby={errors.code ? 'airline-profile-code-error' : 'airline-profile-code-hint'}
              {...form.register('code')}
            />
            {errors.code ? (
              <p id="airline-profile-code-error" className="text-xs text-status-danger">
                {errors.code.message}
              </p>
            ) : (
              <p id="airline-profile-code-hint" className="text-xs text-muted-foreground">
                Two to four letters, stored uppercase.
              </p>
            )}
          </div>

          <div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving profile…' : 'Save profile'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

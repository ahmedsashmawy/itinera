'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { formatMoney, toMinorUnits } from '@/lib/format/money';
import { PLATFORM_CURRENCY } from '@/features/hotels/hotel-format';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Stepper } from '@/components/pickers/stepper';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import type { AirlineProfile } from './types';

const baggageSchema = z.object({
  freeBags: z
    .number({ error: 'Enter the number of free bags.' })
    .int('Use a whole number of bags.')
    .min(0, 'Free bags cannot be negative.')
    .max(10, 'Keep free bags to 10 or fewer.'),
  maxBagKg: z
    .number({ error: 'Enter the weight limit.' })
    .int('Use a whole number of kilograms.')
    .min(1, 'Each bag must allow at least 1 kg.')
    .max(100, 'Keep the limit to 100 kg or fewer.'),
  extraBagPriceMinor: z
    .number({ error: 'Enter the extra-bag price.' })
    .positive('The extra-bag price must be greater than 0.')
    .max(100000, 'Keep the extra-bag price realistic.'),
  maxExtraBags: z
    .number({ error: 'Enter the maximum extra bags.' })
    .int('Use a whole number of bags.')
    .min(0, 'Extra bags cannot be negative.')
    .max(10, 'Keep extra bags to 10 or fewer.'),
});

type BaggageValues = z.infer<typeof baggageSchema>;

const SUMMARY_FIELDS = [
  { field: 'freeBags' as const, fieldId: 'baggage-free-bags', label: 'Free bags' },
  { field: 'maxBagKg' as const, fieldId: 'baggage-max-kg', label: 'Weight per bag' },
  { field: 'extraBagPriceMinor' as const, fieldId: 'baggage-extra-price', label: 'Extra-bag price' },
  { field: 'maxExtraBags' as const, fieldId: 'baggage-max-extra', label: 'Maximum extra bags' },
];

/** FLT-04 / FLT-08: base allowance plus a strictly positive per-extra-bag price. */
export function BaggagePolicyForm({ airline }: { airline: AirlineProfile }) {
  const router = useRouter();
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);

  const policy = airline.baggagePolicy ?? null;
  const defaults = React.useMemo<BaggageValues>(
    () => ({
      freeBags: policy?.freeBags ?? 0,
      maxBagKg: policy?.maxBagKg ?? 23,
      extraBagPriceMinor: policy ? policy.extraBagPriceMinor / 100 : 0,
      maxExtraBags: policy?.maxExtraBags ?? 0,
    }),
    [policy],
  );

  const form = useForm<BaggageValues>({
    resolver: zodResolver(baggageSchema),
    mode: 'onTouched',
    defaultValues: defaults,
  });

  React.useEffect(() => {
    form.reset(defaults);
  }, [defaults, form]);

  React.useEffect(() => {
    if (bannerError) bannerRef.current?.focus();
  }, [bannerError]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;
  // eslint-disable-next-line react-hooks/incompatible-library -- React Hook Form watch API
  const priceMajor = form.watch('extraBagPriceMinor');
  const priceHint = Number.isFinite(priceMajor) && priceMajor > 0
    ? `Charged as ${formatMoney(toMinorUnits(priceMajor, PLATFORM_CURRENCY), PLATFORM_CURRENCY)} per extra bag.`
    : `Enter the amount in ${PLATFORM_CURRENCY}; it is stored as whole cents.`;

  const summaryErrors = SUMMARY_FIELDS.flatMap((entry) =>
    errors[entry.field]?.message ? [{ fieldId: entry.fieldId, label: entry.label }] : [],
  );

  const onSubmit = async (values: BaggageValues) => {
    setBannerError(null);
    try {
      await apiFetch(`/api/airlines/${airline.id}/baggage-policy`, {
        method: 'PUT',
        body: JSON.stringify({
          freeBags: values.freeBags,
          maxBagKg: values.maxBagKg,
          extraBagPriceMinor: toMinorUnits(values.extraBagPriceMinor, PLATFORM_CURRENCY),
          maxExtraBags: values.maxExtraBags,
        }),
      });
      toast.success('Baggage policy saved. New flights will use it.');
      form.reset(values);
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
        <CardTitle as="h2">Baggage policy</CardTitle>
        <CardDescription>
          New flights copy this allowance into each cabin. Flights must have a baggage policy
          before they can be created.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {bannerError ? (
            <Alert ref={bannerRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Baggage policy was not saved</AlertTitle>
              <AlertDescription>{bannerError}</AlertDescription>
            </Alert>
          ) : null}

          {!policy ? (
            <Alert variant="warning">
              <AlertTitle>Set a baggage policy first</AlertTitle>
              <AlertDescription>
                Your airline cannot create flights until this policy is saved.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="baggage-free-bags">Free bags per passenger</Label>
              <Controller
                control={form.control}
                name="freeBags"
                render={({ field }) => (
                  <Stepper
                    id="baggage-free-bags"
                    label="Free bags per passenger"
                    value={field.value}
                    min={0}
                    max={10}
                    onChange={field.onChange}
                    description={errors.freeBags?.message}
                  />
                )}
              />
              {errors.freeBags ? (
                <p id="baggage-free-bags-error" className="text-xs text-status-danger">
                  {errors.freeBags.message}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="baggage-max-kg">Maximum weight per bag (kg)</Label>
              <Input
                id="baggage-max-kg"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                aria-invalid={Boolean(errors.maxBagKg)}
                aria-describedby={errors.maxBagKg ? 'baggage-max-kg-error' : undefined}
                {...form.register('maxBagKg', { valueAsNumber: true })}
              />
              {errors.maxBagKg ? (
                <p id="baggage-max-kg-error" className="text-xs text-status-danger">
                  {errors.maxBagKg.message}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="baggage-extra-price">Extra-bag price ({PLATFORM_CURRENCY})</Label>
              <Input
                id="baggage-extra-price"
                type="number"
                inputMode="decimal"
                min={0.01}
                step={0.01}
                aria-invalid={Boolean(errors.extraBagPriceMinor)}
                aria-describedby={
                  errors.extraBagPriceMinor ? 'baggage-extra-price-error' : 'baggage-extra-price-hint'
                }
                {...form.register('extraBagPriceMinor', { valueAsNumber: true })}
              />
              {errors.extraBagPriceMinor ? (
                <p id="baggage-extra-price-error" className="text-xs text-status-danger">
                  {errors.extraBagPriceMinor.message}
                </p>
              ) : (
                <p id="baggage-extra-price-hint" className="text-xs text-muted-foreground">
                  {priceHint}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="baggage-max-extra">Maximum extra bags</Label>
              <Controller
                control={form.control}
                name="maxExtraBags"
                render={({ field }) => (
                  <Stepper
                    id="baggage-max-extra"
                    label="Maximum extra bags"
                    value={field.value}
                    min={0}
                    max={10}
                    onChange={field.onChange}
                    description={errors.maxExtraBags?.message}
                  />
                )}
              />
              {errors.maxExtraBags ? (
                <p id="baggage-max-extra-error" className="text-xs text-status-danger">
                  {errors.maxExtraBags.message}
                </p>
              ) : (
                <p id="baggage-max-extra-hint" className="text-xs text-muted-foreground">
                  Each extra bag uses the same weight limit as a free bag.
                </p>
              )}
            </div>
          </div>

          <div>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving policy…' : 'Save baggage policy'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

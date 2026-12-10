'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { PlusIcon, TrashIcon } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import type { AirlineProfile } from './types';

const tierSchema = z.object({
  daysBefore: z
    .number({ invalid_type_error: 'Enter the days before departure.' })
    .int('Use a whole number of days.')
    .min(0, 'Thresholds cannot be negative.')
    .max(365, 'Keep thresholds to 365 days or fewer.'),
  refundPercent: z
    .number({ invalid_type_error: 'Enter a refund percentage.' })
    .int('Use a whole percentage.')
    .min(0, 'Refunds cannot be negative.')
    .max(100, 'Refunds cannot exceed 100%.'),
});

const cancellationSchema = z
  .object({
    cancellationTiers: z.array(tierSchema).max(12, 'Keep it to 12 tiers or fewer.'),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<number>();
    for (const tier of value.cancellationTiers) {
      if (seen.has(tier.daysBefore)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cancellationTiers'],
          message: `The ${tier.daysBefore}-day threshold is used twice. Each threshold must be unique.`,
        });
        return;
      }
      seen.add(tier.daysBefore);
    }
  });

type CancellationValues = z.infer<typeof cancellationSchema>;

/** FLT-09: unique days-before thresholds with a refund percentage per tier. */
export function CancellationPolicyForm({ airline }: { airline: AirlineProfile }) {
  const router = useRouter();
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);

  const defaults = React.useMemo<CancellationValues>(
    () => ({
      cancellationTiers: airline.cancellationTiers.map((tier) => ({
        daysBefore: tier.daysBefore,
        refundPercent: tier.refundPercent,
      })),
    }),
    [airline.cancellationTiers],
  );

  const form = useForm<CancellationValues>({
    resolver: zodResolver(cancellationSchema),
    mode: 'onTouched',
    defaultValues: defaults,
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'cancellationTiers',
  });

  React.useEffect(() => {
    form.reset(defaults);
  }, [defaults, form]);

  React.useEffect(() => {
    if (bannerError) bannerRef.current?.focus();
  }, [bannerError]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;
  const tiersError = errors.cancellationTiers?.root?.message ?? errors.cancellationTiers?.message;

  const summaryErrors = fields.flatMap((field, index) => {
    const rowErrors = errors.cancellationTiers?.[index];
    const items: Array<{ fieldId: string; label: string }> = [];
    if (rowErrors?.daysBefore?.message) {
      items.push({
        fieldId: `tier-${index}-days`,
        label: `Tier ${index + 1} threshold`,
      });
    }
    if (rowErrors?.refundPercent?.message) {
      items.push({
        fieldId: `tier-${index}-refund`,
        label: `Tier ${index + 1} refund`,
      });
    }
    return items;
  });

  const onSubmit = async (values: CancellationValues) => {
    setBannerError(null);
    try {
      await apiFetch(`/api/airlines/${airline.id}/cancellation-policy`, {
        method: 'PUT',
        body: JSON.stringify({
          cancellationTiers: values.cancellationTiers.map((tier) => ({
            daysBefore: tier.daysBefore,
            refundPercent: tier.refundPercent,
          })),
        }),
      });
      toast.success('Cancellation policy saved.');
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
        <CardTitle as="h2">Cancellation policy</CardTitle>
        <CardDescription>
          The tier with the highest threshold not exceeding the days remaining sets the refund.
          With no matching tier, the refund is 0%.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {bannerError ? (
            <Alert ref={bannerRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Cancellation policy was not saved</AlertTitle>
              <AlertDescription>{bannerError}</AlertDescription>
            </Alert>
          ) : null}

          {tiersError ? (
            <Alert variant="destructive">
              <AlertTitle>Check the thresholds</AlertTitle>
              <AlertDescription>{tiersError}</AlertDescription>
            </Alert>
          ) : null}

          {fields.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-surface-subtle/40 px-3 py-4 text-sm text-muted-foreground">
              No tiers yet. Add at least one to offer a refund before departure.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {fields.map((field, index) => {
                const rowErrors = errors.cancellationTiers?.[index];
                return (
                  <li
                    key={field.id}
                    className="grid gap-3 rounded-xl border border-border bg-surface-subtle/30 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                  >
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`tier-${index}-days`}>Days before departure</Label>
                      <Input
                        id={`tier-${index}-days`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={365}
                        step={1}
                        aria-invalid={Boolean(rowErrors?.daysBefore)}
                        aria-describedby={
                          rowErrors?.daysBefore ? `tier-${index}-days-error` : undefined
                        }
                        {...form.register(`cancellationTiers.${index}.daysBefore`, {
                          valueAsNumber: true,
                        })}
                      />
                      {rowErrors?.daysBefore ? (
                        <p id={`tier-${index}-days-error`} className="text-xs text-status-danger">
                          {rowErrors.daysBefore.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`tier-${index}-refund`}>Refund percentage</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id={`tier-${index}-refund`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={100}
                          step={1}
                          aria-invalid={Boolean(rowErrors?.refundPercent)}
                          aria-describedby={
                            rowErrors?.refundPercent ? `tier-${index}-refund-error` : undefined
                          }
                          {...form.register(`cancellationTiers.${index}.refundPercent`, {
                            valueAsNumber: true,
                          })}
                        />
                        <span aria-hidden="true" className="text-sm text-muted-foreground">
                          %
                        </span>
                      </div>
                      {rowErrors?.refundPercent ? (
                        <p id={`tier-${index}-refund-error`} className="text-xs text-status-danger">
                          {rowErrors.refundPercent.message}
                        </p>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove tier ${index + 1}`}
                      onClick={() => remove(index)}
                    >
                      <TrashIcon aria-hidden="true" className="size-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="gap-1.5"
              onClick={() => append({ daysBefore: 0, refundPercent: 0 })}
              disabled={fields.length >= 12}
            >
              <PlusIcon aria-hidden="true" className="size-4" />
              Add tier
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving policy…' : 'Save cancellation policy'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

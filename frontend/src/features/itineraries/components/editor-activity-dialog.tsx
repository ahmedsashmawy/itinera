'use client';

import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { Textarea } from '@/components/ui/textarea';
import { CurrencySelect } from '@/components/shared/reference-selects';
import type { CurrencyRow } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { currencyExponent, PLATFORM_CURRENCY } from '@/lib/format/money';
import type { Activity } from '../types';
import { activitySchema, type ActivityValues } from '../editor-validation';

/** Minor units back to the major-unit string the form edits. */
function costToInput(activity?: Activity | null): string {
  if (!activity || activity.costMinor === undefined) return '';
  const exponent = currencyExponent(activity.currency ?? PLATFORM_CURRENCY);
  const major = activity.costMinor / 10 ** exponent;
  return Number.isInteger(major) ? String(major) : major.toFixed(exponent);
}

/**
 * ITN-10: add or edit one activity. Blank optional fields stay empty in the
 * body instead of being sent as empty strings; validation maps backend
 * `VALIDATION_FAILED` details back onto the exact inputs.
 */
export function EditorActivityDialog({
  open,
  onOpenChange,
  activity,
  currencies,
  isPending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity?: Activity | null;
  currencies: CurrencyRow[];
  isPending: boolean;
  onSubmit: (values: ActivityValues) => Promise<void>;
}) {
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      name: activity?.name ?? '',
      description: activity?.description ?? '',
      time: activity?.time ?? '',
      cost: costToInput(activity),
      currency: activity?.currency ?? '',
    },
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const [formError, setFormError] = React.useState<string | null>(null);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  });

  const busy = isPending || isSubmitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{activity ? 'Edit activity' : 'Add activity'}</DialogTitle>
          <DialogDescription>
            Name the stop, describe it in a line or two, and add an optional time and cost.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-name">Name</Label>
            <Input
              id="activity-name"
              maxLength={120}
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-description">Description</Label>
            <Textarea
              id="activity-description"
              maxLength={2000}
              aria-invalid={Boolean(errors.description)}
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-time">Time (optional)</Label>
              <Input
                id="activity-time"
                type="time"
                aria-invalid={Boolean(errors.time)}
                {...register('time')}
              />
              {errors.time && (
                <p className="text-xs text-destructive">{errors.time.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-cost">Cost (optional)</Label>
              <Input
                id="activity-cost"
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={Boolean(errors.cost)}
                {...register('cost')}
              />
              {errors.cost && (
                <p className="text-xs text-destructive">{errors.cost.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="activity-currency">Currency</Label>
              <Controller
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <CurrencySelect
                    value={field.value ?? ''}
                    onChange={field.onChange}
                    initialCurrencies={currencies}
                    allowClear
                    ariaLabel="Activity cost currency"
                    className="w-full"
                    disabled={busy}
                  />
                )}
              />
              {errors.currency && (
                <p className="text-xs text-destructive">{errors.currency.message}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : activity ? 'Save activity' : 'Add activity'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

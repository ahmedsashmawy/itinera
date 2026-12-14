'use client';

import * as React from 'react';
import Link from 'next/link';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Globe as GlobeHemisphereWestIcon,
  Lock as LockIcon,
  Plus as PlusIcon,
  X as XIcon,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DatePicker } from '@/components/pickers/date-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CountrySelect } from '@/components/shared/reference-selects';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import type { CountryRow } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { cn } from '@/lib/utils';
import type { ItineraryVisibility } from '../types';
import {
  itineraryMetaSchema,
  MAX_COUNTRIES,
  type ItineraryMetaValues,
} from '../validation';

export const UNSAVED_ITINERARY_MESSAGE =
  'You have unsaved itinerary details. Leave without saving?';

export function ItineraryMetaForm({
  mode,
  countries,
  initial,
  submitLabel,
  onSubmit,
  onCancelHref,
  onDirtyChange,
}: {
  mode: 'create' | 'edit';
  countries: CountryRow[];
  initial?: {
    title: string;
    countries: string[];
    startDate: string;
    visibility: ItineraryVisibility;
  };
  submitLabel?: string;
  onSubmit: (values: ItineraryMetaValues) => Promise<void>;
  onCancelHref?: string;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [formError, setFormError] = React.useState<string | null>(null);
  const submitLock = React.useRef(false);
  const form = useForm<ItineraryMetaValues>({
    resolver: zodResolver(itineraryMetaSchema),
    defaultValues: {
      title: initial?.title ?? '',
      startDate: initial?.startDate ?? '',
      countries:
        initial && initial.countries.length > 0 ? [...initial.countries] : [''],
      visibility: initial?.visibility ?? 'private',
    },
  });
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting, isDirty, submitCount },
  } = form;

  const visibility = useWatch({ control, name: 'visibility' }) ?? 'private';
  const countryRows = useWatch({ control, name: 'countries' }) ?? [''];

  React.useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const updateCountry = (index: number, code: string) => {
    const next = [...countryRows];
    if (code) {
      // Move a code that already sits in another row instead of duplicating it.
      const duplicate = next.findIndex((entry, entryIndex) => entryIndex !== index && entry === code);
      if (duplicate !== -1) next[duplicate] = '';
    }
    next[index] = code;
    setValue('countries', next, { shouldDirty: true, shouldValidate: true });
  };

  const addCountryRow = () => {
    if (countryRows.length >= MAX_COUNTRIES) return;
    setValue('countries', [...countryRows, ''], { shouldDirty: true });
  };

  const removeCountryRow = (index: number) => {
    const next = countryRows.filter((_, entryIndex) => entryIndex !== index);
    setValue('countries', next.length > 0 ? next : [''], {
      shouldDirty: true,
      shouldValidate: submitCount > 0,
    });
  };

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const saved = {
      ...values,
      title: values.title.trim(),
      countries: values.countries.filter(Boolean),
    };
    try {
      await onSubmit(saved);
      form.reset(saved);
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  });

  const summaryErrors = [
    errors.title ? { fieldId: 'itinerary-title', label: 'Title' } : null,
    errors.startDate ? { fieldId: 'itinerary-start', label: 'Start date' } : null,
    errors.countries ? { fieldId: 'itinerary-countries', label: 'Countries' } : null,
  ].filter((item): item is { fieldId: string; label: string } => item !== null);

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          // Auto-repeat and rapid presses must not create two itineraries.
          if (
            event.repeat ||
            submitLock.current ||
            isSubmitting ||
            (mode === 'edit' && !isDirty)
          ) {
            return;
          }
          submitLock.current = true;
          void Promise.resolve(submit()).finally(() => {
            submitLock.current = false;
          });
        }
      }}
      className="flex flex-col gap-6"
      noValidate
    >
      <FormErrorSummary errors={summaryErrors} submitCount={submitCount} headingAs="h2" />

      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="itinerary-title">Title</Label>
        <Input
          id="itinerary-title"
          className="h-11 rounded-lg"
          placeholder="Cairo and Tokyo in December"
          maxLength={100}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'itinerary-title-error' : 'itinerary-title-hint'}
          {...register('title')}
        />
        {errors.title ? (
          <p id="itinerary-title-error" className="text-xs text-destructive">
            {errors.title.message}
          </p>
        ) : (
          <p id="itinerary-title-hint" className="text-xs text-muted-foreground">
            Up to 100 characters.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Controller
          control={control}
          name="startDate"
          render={({ field }) => (
            <DatePicker
              id="itinerary-start"
              name="startDate"
              label="Start date"
              value={field.value}
              onChange={(value) => field.onChange(value ?? '')}
              invalid={Boolean(errors.startDate)}
              className="w-full"
            />
          )}
        />
        {errors.startDate ? (
          <p id="itinerary-start-error" className="text-xs text-destructive">
            {errors.startDate.message}
          </p>
        ) : (
          <p id="itinerary-start-hint" className="text-xs text-muted-foreground">
            Every day&apos;s date derives from this date; reordering never changes it.
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium leading-none text-foreground">Countries</legend>
        <p className="text-xs text-muted-foreground">
          Add one or more countries in the order the trip visits them.
        </p>
        <div id="itinerary-countries" tabIndex={-1} className="flex flex-col gap-2 outline-none">
          {countryRows.map((code, index) => (
            <div key={index} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <CountrySelect
                  value={code || undefined}
                  onChange={(next) => updateCountry(index, next)}
                  initialCountries={countries}
                  placeholder={`Country ${index + 1}`}
                  ariaLabel={`Country ${index + 1}`}
                  className="w-full"
                />
              </div>
              {countryRows.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeCountryRow(index)}
                  aria-label={`Remove country ${index + 1}`}
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          ))}
        </div>
        {errors.countries && (
          <p className="text-xs text-destructive">{errors.countries.message}</p>
        )}
        {countryRows.length < MAX_COUNTRIES && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={addCountryRow}
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Add another country
          </Button>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-2 text-sm font-medium leading-none text-foreground">
          Visibility
        </legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              {
                value: 'private',
                label: 'Private',
                hint: 'Only you can open it',
                icon: LockIcon,
              },
              {
                value: 'public',
                label: 'Public',
                hint: 'Listed in shared search',
                icon: GlobeHemisphereWestIcon,
              },
            ] as const
          ).map((option) => {
            const active = visibility === option.value;
            const Icon = option.icon;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setValue('visibility', option.value, { shouldDirty: true })}
                aria-pressed={active}
                className={cn(
                  'flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors',
                  active
                    ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                    : 'border-border bg-card hover:border-foreground/30 hover:bg-surface-subtle/50',
                )}
              >
                <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Icon
                    className={cn('size-3.5', active && 'text-primary')}
                    aria-hidden="true"
                  />
                  {option.label}
                </span>
                <span className="text-xs text-muted-foreground">{option.hint}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            disabled={isSubmitting || (mode === 'edit' && !isDirty)}
            aria-describedby={
              mode === 'edit' && !isDirty && !isSubmitting ? 'save-details-reason' : undefined
            }
            title={mode === 'edit' && !isDirty ? 'Edit a field to enable Save details' : undefined}
          >
            {isSubmitting
              ? 'Saving…'
              : (submitLabel ?? (mode === 'create' ? 'Create itinerary' : 'Save details'))}
          </Button>
          {onCancelHref && (
            <Button asChild variant="ghost">
              <Link href={onCancelHref}>Cancel</Link>
            </Button>
          )}
        </div>
        {mode === 'edit' && !isDirty && !isSubmitting && (
          <p id="save-details-reason" className="text-xs text-muted-foreground">
            No changes to save yet. Edit a field above.
          </p>
        )}
      </div>
    </form>
  );
}

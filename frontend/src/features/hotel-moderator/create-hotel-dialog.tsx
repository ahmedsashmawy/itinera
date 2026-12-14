'use client';

import * as React from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Plus as PlusIcon, Star as StarIcon } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { CitySelect, CountrySelect } from '@/components/shared/reference-selects';
import { FormErrorSummary, type FormErrorSummaryItem } from '@/components/shared/form-error-summary';
import { KiboTagsInput } from '@/components/kibo/tags';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { HotelView } from '@/features/hotels/hotel-types';

export interface CreateHotelDialogProps {
  onCreated?: () => void;
}

type CreateHotelBody = components['schemas']['CreateHotelDto'];

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_AMENITIES = 30;
const MAX_AMENITY_LENGTH = 50;

/** Comma or new-line separated, trimmed, de-duplicated case-insensitively. */
export function parseAmenities(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const item = part.trim();
    if (!item || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    result.push(item);
  }
  return result;
}

const optionalTime = (label: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || CLOCK_TIME.test(value), `${label} must be HH:mm (24-hour).`);

const createHotelSchema = z.object({
  name: z.string().trim().min(1, 'Hotel name is required.').max(120, 'Keep the name to 120 characters.'),
  address: z.string().trim().min(1, 'Street address is required.').max(250, 'Keep the address to 250 characters.'),
  countryCode: z.string().regex(/^[A-Z]{2}$/, 'Choose a country.'),
  cityId: z.string().trim().min(1, 'Choose a city in that country.'),
  description: z.string().trim().max(2000, 'Keep the description to 2,000 characters.'),
  starClass: z.string().regex(/^[1-5]$/, 'Choose a star class from 1 to 5.'),
  amenities: z.string().superRefine((value, ctx) => {
    const items = parseAmenities(value);
    if (items.length > MAX_AMENITIES) {
      ctx.addIssue({ code: 'custom', message: `List at most ${MAX_AMENITIES} amenities.` });
    }
    const tooLong = items.find((item) => item.length > MAX_AMENITY_LENGTH);
    if (tooLong) {
      ctx.addIssue({
        code: 'custom',
        message: `"${tooLong.slice(0, 20)}…" is longer than ${MAX_AMENITY_LENGTH} characters.`,
      });
    }
  }),
  checkInTime: optionalTime('Check-in time'),
  checkOutTime: optionalTime('Check-out time'),
});

type CreateHotelValues = z.infer<typeof createHotelSchema>;

const DEFAULT_VALUES: CreateHotelValues = {
  name: '',
  address: '',
  countryCode: '',
  cityId: '',
  description: '',
  starClass: '',
  amenities: '',
  checkInTime: '',
  checkOutTime: '',
};

/** Only the DTO's keys, and optional ones only when filled (`forbidNonWhitelisted`). */
export function toCreateHotelBody(values: CreateHotelValues): CreateHotelBody {
  const amenities = parseAmenities(values.amenities);
  const description = values.description.trim();
  return {
    name: values.name.trim(),
    address: values.address.trim(),
    countryCode: values.countryCode,
    cityId: values.cityId,
    starClass: Number(values.starClass),
    ...(description ? { description } : {}),
    ...(amenities.length > 0 ? { amenities } : {}),
    ...(values.checkInTime ? { checkInTime: values.checkInTime } : {}),
    ...(values.checkOutTime ? { checkOutTime: values.checkOutTime } : {}),
  };
}

const FIELD_LABELS: Array<[keyof CreateHotelValues, string]> = [
  ['name', 'Hotel name'],
  ['address', 'Street address'],
  ['countryCode', 'Country'],
  ['cityId', 'City'],
  ['starClass', 'Star class'],
  ['description', 'Description'],
  ['amenities', 'Amenities'],
  ['checkInTime', 'Check-in time'],
  ['checkOutTime', 'Check-out time'],
];

const fieldId = (field: keyof CreateHotelValues) => `create-hotel-${field}`;

/**
 * HTL-01 (admin): create a hotel profile from `/admin/providers` via `POST /api/hotels`.
 * Location uses P1's reference selects; the city list narrows to the chosen country.
 * Times are optional here: the hotel's moderator sets them with the policies (HTL-09).
 */
export function CreateHotelDialog({ onCreated }: CreateHotelDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const form = useForm<CreateHotelValues>({
    resolver: zodResolver(createHotelSchema),
    mode: 'onTouched',
    defaultValues: DEFAULT_VALUES,
  });
  const { errors, isSubmitting, submitCount } = form.formState;
  const countryCode = useWatch({ control: form.control, name: 'countryCode' });

  const handleOpenChange = (next: boolean) => {
    if (isSubmitting) return;
    setOpen(next);
    if (!next) {
      form.reset(DEFAULT_VALUES);
      setFormError(null);
    }
  };

  const onSubmit = async (values: CreateHotelValues) => {
    setFormError(null);
    try {
      const hotel = await apiFetch<HotelView>('/api/hotels', {
        method: 'POST',
        body: JSON.stringify(toCreateHotelBody(values)),
      });
      toast.success(`${hotel.name} was created`, {
        description: `Hotel ID ${hotel.id}. Assign a hotel moderator to manage rooms and policies.`,
      });
      form.reset(DEFAULT_VALUES);
      setOpen(false);
      onCreated?.();
    } catch (error) {
      setFormError(applyApiErrors(form, error));
    }
  };

  const summaryErrors: FormErrorSummaryItem[] = FIELD_LABELS.filter(([field]) => errors[field]).map(
    ([field, label]) => ({ fieldId: fieldId(field), label }),
  );

  const describedBy = (field: keyof CreateHotelValues, hintId?: string) =>
    [errors[field] ? `${fieldId(field)}-error` : null, hintId].filter(Boolean).join(' ') || undefined;

  const fieldError = (field: keyof CreateHotelValues) =>
    errors[field] ? (
      <p id={`${fieldId(field)}-error`} className="text-xs text-status-danger">
        {errors[field]?.message}
      </p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button">
          <PlusIcon aria-hidden="true" />
          Add hotel
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-semibold">Add a hotel</DialogTitle>
          <DialogDescription>
            Create the hotel profile. Its moderator adds rooms, photos and the cancellation policy afterwards.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>The hotel was not created</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <FormErrorSummary errors={summaryErrors} submitCount={submitCount} headingAs="h3" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={fieldId('name')}>Hotel name</Label>
              <Input
                id={fieldId('name')}
                autoComplete="off"
                placeholder="Nile View Hotel"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={describedBy('name')}
                {...form.register('name')}
              />
              {fieldError('name')}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={fieldId('address')}>Street address</Label>
              <Input
                id={fieldId('address')}
                autoComplete="street-address"
                placeholder="12 Corniche El Nil, Garden City"
                aria-invalid={Boolean(errors.address)}
                aria-describedby={describedBy('address')}
                {...form.register('address')}
              />
              {fieldError('address')}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground">
                Country
              </span>
              <div id={fieldId('countryCode')} tabIndex={-1} className="rounded-md focus:outline-2 focus:outline-ring">
                <Controller
                  control={form.control}
                  name="countryCode"
                  render={({ field }) => (
                    <CountrySelect
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        field.onBlur();
                        if (value !== field.value) {
                          form.setValue('cityId', '', { shouldValidate: form.formState.isSubmitted });
                        }
                      }}
                      ariaLabel="Country"
                    />
                  )}
                />
              </div>
              {fieldError('countryCode')}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground">
                City
              </span>
              <div id={fieldId('cityId')} tabIndex={-1} className="rounded-md focus:outline-2 focus:outline-ring">
                <Controller
                  control={form.control}
                  name="cityId"
                  render={({ field }) => (
                    <CitySelect
                      value={field.value}
                      countryCode={countryCode || undefined}
                      onChange={(value) => {
                        field.onChange(value);
                        field.onBlur();
                      }}
                      disabled={!countryCode}
                      placeholder={countryCode ? 'Select city...' : 'Choose a country first'}
                      ariaLabel="City"
                    />
                  )}
                />
              </div>
              {fieldError('cityId')}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span id={`${fieldId('starClass')}-label`} className="text-sm font-medium text-foreground">
                Star class
              </span>
              <Controller
                control={form.control}
                name="starClass"
                render={({ field }) => (
                  <ToggleGroup
                    id={fieldId('starClass')}
                    type="single"
                    value={field.value}
                    onValueChange={(value) => {
                      if (value) field.onChange(value);
                      field.onBlur();
                    }}
                    aria-labelledby={`${fieldId('starClass')}-label`}
                    aria-describedby={describedBy('starClass')}
                    className="w-full justify-between sm:w-auto sm:justify-start"
                  >
                    {['1', '2', '3', '4', '5'].map((star) => (
                      <ToggleGroupItem
                        key={star}
                        value={star}
                        aria-label={`${star} ${star === '1' ? 'star' : 'stars'}`}
                        className="min-h-11 min-w-11 flex-1 sm:flex-none"
                      >
                        <StarIcon aria-hidden="true" fill={field.value === star ? "currentColor" : "none"} />
                        {star}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                )}
              />
              {fieldError('starClass')}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={fieldId('description')}>
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id={fieldId('description')}
                rows={3}
                placeholder="Rooms facing the river, five minutes from Tahrir Square."
                aria-invalid={Boolean(errors.description)}
                aria-describedby={describedBy('description')}
                {...form.register('description')}
              />
              {fieldError('description')}
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={fieldId('amenities')}>
                Amenities <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Controller
                control={form.control}
                name="amenities"
                render={({ field }) => (
                  <KiboTagsInput
                    id={fieldId('amenities')}
                    prefix=""
                    preserveCase
                    value={parseAmenities(field.value)}
                    onChange={(tags) => {
                      field.onChange(tags.join(', '));
                      field.onBlur();
                    }}
                    maxTags={MAX_AMENITIES}
                    maxTagLength={MAX_AMENITY_LENGTH}
                    placeholder="Wi-Fi, Pool, Breakfast"
                    ariaLabel="Amenities"
                    ariaDescribedBy={describedBy('amenities', `${fieldId('amenities')}-hint`)}
                  />
                )}
              />
              <p id={`${fieldId('amenities')}-hint`} className="text-xs text-muted-foreground">
                Press Enter or comma to add each amenity. Up to {MAX_AMENITIES}, each at most {MAX_AMENITY_LENGTH} characters.
              </p>
              {fieldError('amenities')}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={fieldId('checkInTime')}>
                Check-in from <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={fieldId('checkInTime')}
                type="time"
                step={60}
                aria-invalid={Boolean(errors.checkInTime)}
                aria-describedby={describedBy('checkInTime')}
                {...form.register('checkInTime')}
              />
              {fieldError('checkInTime')}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={fieldId('checkOutTime')}>
                Check-out until <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={fieldId('checkOutTime')}
                type="time"
                step={60}
                aria-invalid={Boolean(errors.checkOutTime)}
                aria-describedby={describedBy('checkOutTime')}
                {...form.register('checkOutTime')}
              />
              {fieldError('checkOutTime')}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Times are local to the hotel. A hotel takes bookings only once both times are set.
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create hotel'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import * as React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { ApiRequestError } from '@/lib/api/types';
import { formatMoney, toMinorUnits } from '@/lib/format/money';
import { PLATFORM_CURRENCY } from '@/features/hotels/hotel-format';
import { Button } from '@/components/ui/button';
import { Stepper } from '@/components/pickers/stepper';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import { CABIN_CLASSES, CABIN_LABELS, type AirlineProfile, type CabinClass, type OperatorCabin, type OperatorFlight } from './types';

const cabinBaseSchema = {
  capacity: z
    .number({ error: 'Enter the seat count.' })
    .int('Use a whole number of seats.')
    .min(1, 'Each cabin needs at least one seat.')
    .max(1000, 'Keep capacity to 1000 seats or fewer.'),
  priceMinor: z
    .number({ error: 'Enter the price.' })
    .positive('Price must be greater than 0.')
    .max(1000000, 'Keep the price realistic.'),
  freeBags: z
    .number({ error: 'Enter the free bag count.' })
    .int('Use a whole number of bags.')
    .min(0, 'Free bags cannot be negative.')
    .max(10, 'Keep free bags to 10 or fewer.'),
  maxBagKg: z
    .number({ error: 'Enter the weight limit.' })
    .int('Use a whole number of kilograms.')
    .min(1, 'Each bag must allow at least 1 kg.')
    .max(100, 'Keep the limit to 100 kg or fewer.'),
};

const cabinSchema = z.object(cabinBaseSchema);
const addCabinSchema = z.object({
  cabinClass: z.enum(['economy', 'premium_economy', 'business', 'first'], {
    error: 'Choose a cabin class.',
  }),
  ...cabinBaseSchema,
});

type CabinValues = z.infer<typeof cabinSchema>;
type AddCabinValues = z.infer<typeof addCabinSchema>;

const CABIN_SUMMARY_FIELDS = [
  { field: 'capacity' as const, fieldId: 'cabin-capacity', label: 'Seat count' },
  { field: 'priceMinor' as const, fieldId: 'cabin-price', label: 'Price' },
  { field: 'freeBags' as const, fieldId: 'cabin-free-bags', label: 'Free bags' },
  { field: 'maxBagKg' as const, fieldId: 'cabin-max-kg', label: 'Weight per bag' },
];

function CabinEditor({
  flight,
  cabin,
  onSaved,
}: {
  flight: OperatorFlight;
  cabin: OperatorCabin;
  onSaved: () => void;
}) {
  const defaults = React.useMemo<CabinValues>(
    () => ({
      capacity: cabin.capacity,
      priceMinor: cabin.priceMinor / 100,
      freeBags: cabin.freeBags,
      maxBagKg: cabin.maxBagKg,
    }),
    [cabin],
  );

  const form = useForm<CabinValues>({
    resolver: zodResolver(cabinSchema),
    mode: 'onTouched',
    defaultValues: defaults,
  });

  React.useEffect(() => {
    form.reset(defaults);
  }, [defaults, form]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;
  const summaryErrors = CABIN_SUMMARY_FIELDS.flatMap((entry) =>
    errors[entry.field]?.message ? [{ fieldId: `${entry.fieldId}-${cabin.id}`, label: `${CABIN_LABELS[cabin.cabinClass]} ${entry.label.toLowerCase()}` }] : [],
  );

  const onSubmit = async (values: CabinValues) => {
    try {
      await apiFetch(`/api/flights/${flight.id}/cabins/${cabin.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          capacity: values.capacity,
          priceMinor: toMinorUnits(values.priceMinor, PLATFORM_CURRENCY),
          freeBags: values.freeBags,
          maxBagKg: values.maxBagKg,
        }),
      });
      toast.success(`${CABIN_LABELS[cabin.cabinClass]} cabin saved.`);
      form.reset(values);
      onSaved();
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === 'CAPACITY_BELOW_BOOKED') {
        form.setError('capacity', { type: 'server', message: error.message });
        toast.error(error.message);
        return;
      }
      toast.error(applyApiErrors(form, error));
    }
  };

  const booked = Math.max(0, cabin.capacity - cabin.available - cabin.held);

  return (
    <li className="rounded-xl border border-border bg-card p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-semibold text-foreground">
            {CABIN_LABELS[cabin.cabinClass]}
          </h4>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {formatMoney(cabin.priceMinor, PLATFORM_CURRENCY)}
          </span>
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          {cabin.available} available · {booked} booked · {cabin.held} held
        </p>
      </div>

      <form className="flex flex-col gap-3" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`cabin-capacity-${cabin.id}`}>Seats</Label>
            <Input
              id={`cabin-capacity-${cabin.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              step={1}
              aria-invalid={Boolean(errors.capacity)}
              {...form.register('capacity', { valueAsNumber: true })}
            />
            {errors.capacity ? (
              <p className="text-xs text-status-danger">{errors.capacity.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`cabin-price-${cabin.id}`}>Price ({PLATFORM_CURRENCY})</Label>
            <Input
              id={`cabin-price-${cabin.id}`}
              type="number"
              inputMode="decimal"
              min={0.01}
              step={0.01}
              aria-invalid={Boolean(errors.priceMinor)}
              {...form.register('priceMinor', { valueAsNumber: true })}
            />
            {errors.priceMinor ? (
              <p className="text-xs text-status-danger">{errors.priceMinor.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`cabin-free-bags-${cabin.id}`}>Free bags</Label>
            <Controller
              control={form.control}
              name="freeBags"
              render={({ field }) => (
                <Stepper
                  id={`cabin-free-bags-${cabin.id}`}
                  label="Free bags"
                  value={field.value}
                  min={0}
                  max={10}
                  onChange={field.onChange}
                  description={errors.freeBags?.message}
                />
              )}
            />
            {errors.freeBags ? (
              <p className="text-xs text-status-danger">{errors.freeBags.message}</p>
            ) : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`cabin-max-kg-${cabin.id}`}>Max kg/bag</Label>
            <Input
              id={`cabin-max-kg-${cabin.id}`}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              step={1}
              aria-invalid={Boolean(errors.maxBagKg)}
              {...form.register('maxBagKg', { valueAsNumber: true })}
            />
            {errors.maxBagKg ? (
              <p className="text-xs text-status-danger">{errors.maxBagKg.message}</p>
            ) : null}
          </div>
        </div>
        <div>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? 'Saving cabin…' : 'Save cabin'}
          </Button>
        </div>
      </form>
    </li>
  );
}

function AddCabinForm({
  flight,
  airline,
  onSaved,
}: {
  flight: OperatorFlight;
  airline: AirlineProfile;
  onSaved: () => void;
}) {
  const usedClasses = React.useMemo(
    () => flight.cabins.map((cabin) => cabin.cabinClass),
    [flight.cabins],
  );
  const availableClasses = React.useMemo(
    () => CABIN_CLASSES.filter((value) => !usedClasses.includes(value)),
    [usedClasses],
  );

  const defaults = React.useMemo<AddCabinValues>(
    () => ({
      cabinClass: (availableClasses[0] ?? 'economy') as CabinClass,
      capacity: 120,
      priceMinor: 250,
      freeBags: airline.baggagePolicy?.freeBags ?? 1,
      maxBagKg: airline.baggagePolicy?.maxBagKg ?? 23,
    }),
    [airline.baggagePolicy, availableClasses],
  );

  const form = useForm<AddCabinValues>({
    resolver: zodResolver(addCabinSchema),
    mode: 'onTouched',
    defaultValues: defaults,
  });

  React.useEffect(() => {
    form.reset(defaults);
  }, [defaults, form]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;

  const onSubmit = async (values: AddCabinValues) => {
    try {
      await apiFetch(`/api/flights/${flight.id}/cabins`, {
        method: 'POST',
        body: JSON.stringify({
          cabinClass: values.cabinClass,
          capacity: values.capacity,
          priceMinor: toMinorUnits(values.priceMinor, PLATFORM_CURRENCY),
          freeBags: values.freeBags,
          maxBagKg: values.maxBagKg,
        }),
      });
      toast.success(`${CABIN_LABELS[values.cabinClass]} cabin added.`);
      form.reset({ ...defaults, cabinClass: values.cabinClass });
      onSaved();
    } catch (error) {
      toast.error(applyApiErrors(form, error));
    }
  };

  if (availableClasses.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border bg-surface-subtle/40 px-3 py-3 text-sm text-muted-foreground">
        All four cabin classes are already defined. Save an existing cabin to adjust it.
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface-subtle/30 p-3"
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <h4 className="text-sm font-semibold text-foreground">Add a cabin</h4>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-cabin-class">Class</Label>
          <Controller
            control={form.control}
            name="cabinClass"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(next) => field.onChange(next as CabinClass)}
              >
                <SelectTrigger id="new-cabin-class" aria-invalid={Boolean(errors.cabinClass)}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableClasses.map((value) => (
                    <SelectItem key={value} value={value}>
                      {CABIN_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.cabinClass ? (
            <p className="text-xs text-status-danger">{errors.cabinClass.message}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-cabin-capacity">Seats</Label>
          <Input
            id="new-cabin-capacity"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            step={1}
            aria-invalid={Boolean(errors.capacity)}
            {...form.register('capacity', { valueAsNumber: true })}
          />
          {errors.capacity ? (
            <p className="text-xs text-status-danger">{errors.capacity.message}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-cabin-price">Price ({PLATFORM_CURRENCY})</Label>
          <Input
            id="new-cabin-price"
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            aria-invalid={Boolean(errors.priceMinor)}
            {...form.register('priceMinor', { valueAsNumber: true })}
          />
          {errors.priceMinor ? (
            <p className="text-xs text-status-danger">{errors.priceMinor.message}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-cabin-free-bags">Free bags</Label>
          <Controller
            control={form.control}
            name="freeBags"
            render={({ field }) => (
              <Stepper
                id="new-cabin-free-bags"
                label="Free bags"
                value={field.value}
                min={0}
                max={10}
                onChange={field.onChange}
                description={errors.freeBags?.message}
              />
            )}
          />
          {errors.freeBags ? (
            <p className="text-xs text-status-danger">{errors.freeBags.message}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-cabin-max-kg">Max kg/bag</Label>
          <Input
            id="new-cabin-max-kg"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            aria-invalid={Boolean(errors.maxBagKg)}
            {...form.register('maxBagKg', { valueAsNumber: true })}
          />
          {errors.maxBagKg ? (
            <p className="text-xs text-status-danger">{errors.maxBagKg.message}</p>
          ) : null}
        </div>
      </div>
      <div>
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          {busy ? 'Adding cabin…' : 'Add cabin'}
        </Button>
      </div>
    </form>
  );
}

export interface CabinManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  flight: OperatorFlight | null;
  airline: AirlineProfile;
  onSaved: () => void;
}

/** FLT-04 / FLT-05: cabin price, seat count and allowance management per flight. */
export function CabinManagerDialog({
  open,
  onOpenChange,
  flight,
  airline,
  onSaved,
}: CabinManagerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {flight ? `Cabins · ${flight.flightNumber}` : 'Cabins'}
          </DialogTitle>
          <DialogDescription>
            {flight
              ? `${flight.departureAirportId} → ${flight.arrivalAirportId}. Seat counts cannot drop below seats already booked or held. Only Scheduled flights can change.`
              : 'Choose a flight to manage its cabins.'}
          </DialogDescription>
        </DialogHeader>

        {flight ? (
          <div className="flex flex-col gap-4">
            {flight.cabins.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-surface-subtle/40 px-3 py-4 text-sm text-muted-foreground">
                This flight has no cabins yet, so it cannot be booked. Add at least one below.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {flight.cabins.map((cabin) => (
                  <CabinEditor
                    key={cabin.id}
                    flight={flight}
                    cabin={cabin}
                    onSaved={onSaved}
                  />
                ))}
              </ul>
            )}

            <AddCabinForm flight={flight} airline={airline} onSaved={onSaved} />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

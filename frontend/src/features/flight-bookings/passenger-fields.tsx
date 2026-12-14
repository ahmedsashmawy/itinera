'use client';

import {
  Controller,
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from 'react-hook-form';
import { Plus as PlusIcon, Trash2 as TrashIcon } from 'lucide-react';
import { formatMoney } from '@/lib/format/money';
import { PLATFORM_CURRENCY } from '@/features/hotels/hotel-format';
import { DatePicker } from '@/components/pickers/date-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PASSENGER_TYPE_HINTS, PASSENGER_TYPE_LABELS } from '@/features/flight-search/labels';
import type { PassengerType } from './types';
import type { PassengerFormValues } from './validation';

export interface PassengerFieldsProps {
  index: number;
  passengerType: PassengerType;
  control: Control<PassengerFormValues>;
  register: UseFormRegister<PassengerFormValues>;
  errors: FieldErrors<PassengerFormValues>;
  localDepartureDate: string;
  maxExtraBags: number;
  maxBagKg: number;
  freeBags: number;
  extraBagPrices: number[];
  segmentCount: number;
}

/**
 * `FLT-19`: one passenger's identity plus their optional extra baggage. Bags
 * are `{ weightKg }` objects — never a count — and the caps mirror the cabin
 * snapshot the hold returned.
 */
export function PassengerFields({
  index,
  passengerType,
  control,
  register,
  errors,
  maxExtraBags,
  maxBagKg,
  freeBags,
  extraBagPrices,
  segmentCount,
}: PassengerFieldsProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `passengers.${index}.extraBags`,
  });
  const passengerErrors = errors.passengers?.[index];
  const bagListErrors = passengerErrors?.extraBags;
  const bagArrayMessage = Array.isArray(bagListErrors) ? undefined : bagListErrors?.message;
  const bagPriceLabel = describeExtraBagPrices(extraBagPrices);

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5">
      <legend className="px-1 text-sm font-semibold text-foreground">
        Passenger {index + 1} · {PASSENGER_TYPE_LABELS[passengerType]}
      </legend>
      <p className="-mt-2 text-xs text-muted-foreground">
        {PASSENGER_TYPE_HINTS[passengerType]}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`passenger-${index}-name`}>Full name</Label>
          <Input
            id={`passenger-${index}-name`}
            autoComplete="name"
            aria-invalid={Boolean(passengerErrors?.name)}
            {...register(`passengers.${index}.name`)}
          />
          {passengerErrors?.name?.message && (
            <p className="text-xs text-status-danger">{passengerErrors.name.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Controller
            control={control}
            name={`passengers.${index}.dob`}
            render={({ field }) => (
              <DatePicker
                id={`passenger-${index}-dob`}
                name={`passengers.${index}.dob`}
                label="Date of birth"
                captionLayout="dropdown"
                maxDate={todayIso()}
                value={field.value}
                onChange={(value) => field.onChange(value ?? '')}
                invalid={Boolean(passengerErrors?.dob)}
              />
            )}
          />
          {passengerErrors?.dob?.message && (
            <p className="text-xs text-status-danger">{passengerErrors.dob.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`passenger-${index}-passport`}>Passport / ID number</Label>
          <Input
            id={`passenger-${index}-passport`}
            autoComplete="off"
            aria-invalid={Boolean(passengerErrors?.passportNo)}
            {...register(`passengers.${index}.passportNo`)}
          />
          {passengerErrors?.passportNo?.message && (
            <p className="text-xs text-status-danger">{passengerErrors.passportNo.message}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">Extra baggage</span>
          <span className="text-xs text-muted-foreground">
            {freeBags} free checked bag{freeBags === 1 ? '' : 's'} · {bagPriceLabel} · max{' '}
            {maxBagKg} kg each
          </span>
        </div>

        {fields.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No extra bags added.{' '}
            {segmentCount > 1
              ? 'Each bag is charged on every segment.'
              : 'Bags are charged once per flight.'}
          </p>
        )}

        {fields.map((field, bagIndex) => {
          const bagErrors = Array.isArray(bagListErrors) ? bagListErrors[bagIndex] : undefined;
          return (
            <div key={field.id} className="flex items-end gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Label
                  htmlFor={`passenger-${index}-bag-${bagIndex}`}
                  className="text-xs text-muted-foreground"
                >
                  Bag {bagIndex + 1} weight (kg)
                </Label>
                <Input
                  id={`passenger-${index}-bag-${bagIndex}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxBagKg}
                  step="1"
                  aria-invalid={Boolean(bagErrors?.weightKg)}
                  className="h-9 font-mono tabular-nums"
                  {...register(`passengers.${index}.extraBags.${bagIndex}.weightKg`, {
                    valueAsNumber: true,
                  })}
                />
                {bagErrors?.weightKg?.message && (
                  <p className="text-xs text-status-danger">{bagErrors.weightKg.message}</p>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove bag ${bagIndex + 1}`}
                onClick={() => remove(bagIndex)}
                className="mb-0.5"
              >
                <TrashIcon aria-hidden="true" className="size-4" />
              </Button>
            </div>
          );
        })}

        {bagArrayMessage && <p className="text-xs text-status-danger">{bagArrayMessage}</p>}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={fields.length >= maxExtraBags}
          onClick={() => append({ weightKg: Math.max(1, maxBagKg) })}
        >
          <PlusIcon aria-hidden="true" className="size-3.5" />
          Add extra bag
        </Button>
      </div>
    </fieldset>
  );
}

/** Today as a local calendar date (`YYYY-MM-DD`); a birth date can never be later. */
function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * The cabin snapshot prices extra bags per segment, and an outbound and return
 * airline can charge different fees. Show the exact split instead of implying
 * one fee covers the whole itinerary.
 */
function describeExtraBagPrices(prices: readonly number[]): string {
  const unique = Array.from(new Set(prices));
  if (unique.length <= 1) {
    const suffix = prices.length > 1 ? ' per segment' : '';
    return `${formatMoney(unique[0] ?? 0, PLATFORM_CURRENCY)} per extra bag${suffix}`;
  }
  if (prices.length === 2) {
    return `${formatMoney(prices[0] ?? 0, PLATFORM_CURRENCY)} outbound · ${formatMoney(
      prices[1] ?? 0,
      PLATFORM_CURRENCY,
    )} return per extra bag`;
  }
  return `${formatMoney(Math.min(...unique), PLATFORM_CURRENCY)} to ${formatMoney(
    Math.max(...unique),
    PLATFORM_CURRENCY,
  )} per extra bag per segment`;
}

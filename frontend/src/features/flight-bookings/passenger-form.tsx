'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { PLATFORM_CURRENCY } from '@/lib/format/money';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AnimatedMoney } from '@/components/shared/motion-primitives';
import {
  FormErrorSummary,
  type FormErrorSummaryItem,
} from '@/components/shared/form-error-summary';
import { ResendVerificationButton } from '@/features/auth/resend-verification-button';
import { PassengerFields } from './passenger-fields';
import { bookingTotalMinor, expandCounts, extraBagPricesFor, maxBagKgFor, maxExtraBagsFor, freeBagsFor } from './pricing';
import type { CompletedBooking, HoldResult, PassengerCounts } from './types';
import { buildPassengerSchema, type PassengerFormValues } from './validation';

export interface PassengerFormProps {
  hold: HoldResult;
  counts: PassengerCounts;
  localDepartureDate: string;
  email?: string;
  expired?: boolean;
  onCompleted: (booking: CompletedBooking) => void;
  onHoldExpired: () => void;
}

/**
 * `FLT-19`, `FLT-21`: the passenger step. Drafts stay in the form when the
 * backend rejects a field (`GEN-02`), and the running total mirrors the fare
 * model before the summary is shown.
 */
export function PassengerForm({
  hold,
  counts,
  localDepartureDate,
  email,
  expired = false,
  onCompleted,
  onHoldExpired,
}: PassengerFormProps) {
  const passengerTypes = React.useMemo(() => expandCounts(counts), [counts]);
  const maxBagKg = React.useMemo(() => maxBagKgFor(hold.segments), [hold.segments]);
  const maxExtraBags = React.useMemo(() => maxExtraBagsFor(hold.segments), [hold.segments]);
  const freeBags = React.useMemo(() => freeBagsFor(hold.segments), [hold.segments]);
  const extraBagPrices = React.useMemo(
    () => extraBagPricesFor(hold.segments),
    [hold.segments],
  );
  const segmentCount = hold.segments.length;

  const defaultValues = React.useMemo<PassengerFormValues>(
    () => ({
      passengers: passengerTypes.map((passengerType) => ({
        name: '',
        dob: '',
        passengerType,
        passportNo: '',
        extraBags: [],
      })),
    }),
    [passengerTypes],
  );

  const schema = React.useMemo(
    () => buildPassengerSchema({ localDepartureDate, maxBagKg, maxExtraBags }),
    [localDepartureDate, maxBagKg, maxExtraBags],
  );

  const form = useForm<PassengerFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: 'onBlur',
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = React.useState(false);

  const watchedPassengers = useWatch({ control: form.control, name: 'passengers' });

  const liveTotalMinor = React.useMemo(() => {
    const legs = hold.segments.map((segment) => ({
      priceMinor: segment.priceMinor,
      baggage: segment.baggage,
    }));
    const passengers = (watchedPassengers ?? defaultValues.passengers).map((passenger) => ({
      passengerType: passenger.passengerType,
      extraBags: passenger.extraBags ?? [],
    }));
    return bookingTotalMinor(legs, passengers);
  }, [hold.segments, watchedPassengers, defaultValues.passengers]);

  const summaryItems = React.useMemo<FormErrorSummaryItem[]>(() => {
    const items: FormErrorSummaryItem[] = [];
    const passengers = form.formState.errors.passengers;
    if (!Array.isArray(passengers)) return items;
    passengers.forEach((passenger, index) => {
      if (!passenger) return;
      if (passenger.name) {
        items.push({ fieldId: `passenger-${index}-name`, label: `Passenger ${index + 1} name` });
      }
      if (passenger.dob) {
        items.push({
          fieldId: `passenger-${index}-dob`,
          label: `Passenger ${index + 1} date of birth`,
        });
      }
      if (passenger.passportNo) {
        items.push({
          fieldId: `passenger-${index}-passport`,
          label: `Passenger ${index + 1} passport`,
        });
      }
      if (Array.isArray(passenger.extraBags)) {
        passenger.extraBags.forEach((bag: { weightKg?: unknown } | undefined, bagIndex: number) => {
          if (bag?.weightKg) {
            items.push({
              fieldId: `passenger-${index}-bag-${bagIndex}`,
              label: `Passenger ${index + 1} bag ${bagIndex + 1}`,
            });
          }
        });
      }
    });
    return items;
  }, [form.formState.errors]);

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    setNeedsVerification(false);
    try {
      const payload = {
        bookingId: hold.bookingId,
        passengers: values.passengers.map((passenger) => ({
          name: passenger.name.trim(),
          dob: passenger.dob,
          passengerType: passenger.passengerType,
          passportNo: passenger.passportNo.trim(),
          ...(passenger.extraBags.length > 0
            ? { extraBags: passenger.extraBags.map((bag) => ({ weightKg: bag.weightKg })) }
            : {}),
        })),
      };
      const booking = await apiFetch<CompletedBooking>('/api/flight-bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onCompleted(booking);
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        if (cause.code === 'HOLD_EXPIRED' || cause.code === 'NO_HOLD') {
          onHoldExpired();
        }
        if (cause.code === 'EMAIL_NOT_VERIFIED') {
          setNeedsVerification(true);
        }
        setFormError(applyApiErrors(form, cause));
      } else {
        setFormError(
          cause instanceof Error ? cause.message : 'Something went wrong. Please try again.',
        );
      }
    }
  });

  const isSubmitting = form.formState.isSubmitting;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold text-foreground">Passenger details</h2>
        <p className="text-xs text-muted-foreground">
          {passengerTypes.length} passenger{passengerTypes.length === 1 ? '' : 's'} · names must
          match the travel documents
        </p>
      </div>

      <FormErrorSummary errors={summaryItems} submitCount={form.formState.submitCount} />

      {formError && (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>We could not save the passengers</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>{formError}</span>
            {needsVerification && email && <ResendVerificationButton email={email} />}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex min-w-0 flex-col gap-4">
        {passengerTypes.map((passengerType, index) => (
          <PassengerFields
            key={index}
            index={index}
            passengerType={passengerType}
            control={form.control}
            register={form.register}
            errors={form.formState.errors}
            localDepartureDate={localDepartureDate}
            maxExtraBags={maxExtraBags}
            maxBagKg={maxBagKg}
            freeBags={freeBags}
            extraBagPrices={extraBagPrices}
            segmentCount={segmentCount}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">Running total</span>
          <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
            <AnimatedMoney amountMinor={liveTotalMinor} currency={PLATFORM_CURRENCY} />
          </span>
        </div>
        <Button type="submit" variant="accent" disabled={isSubmitting || expired} className="w-full sm:w-auto">
          {isSubmitting ? 'Saving passengers…' : 'Review booking summary'}
        </Button>
      </div>
    </form>
  );
}

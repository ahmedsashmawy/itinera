'use client';

import * as React from 'react';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api/client';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import { formatDuration } from '@/lib/format/dates';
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
import { DatePicker } from '@/components/pickers/date-picker';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import { fetchAllPages } from '@/components/shared/reference-selects';
import { AirportCombobox } from '@/features/flights/airport-combobox';
import type { AirportRow } from '@/lib/api/types';
import { arrivalAfterDeparture, flightDurationMinutes } from './flight-time';
import type { OperatorFlight } from './types';

const WALL_CLOCK_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const AIRPORT_PATTERN = /^[A-Z]{3}$/;

const flightSchema = z
  .object({
    flightNumber: z
      .string()
      .trim()
      .min(1, 'Enter the flight number.')
      .max(20, 'Keep the flight number to 20 characters or fewer.')
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9 -]{0,19}$/,
        'Use letters, digits, spaces or hyphens, starting with a letter or digit.',
      ),
    departureAirportId: z.string().regex(AIRPORT_PATTERN, 'Choose the departure airport.'),
    arrivalAirportId: z.string().regex(AIRPORT_PATTERN, 'Choose the arrival airport.'),
    departureLocal: z
      .string()
      .regex(WALL_CLOCK_PATTERN, 'Choose the departure date and local time.'),
    arrivalLocal: z.string().regex(WALL_CLOCK_PATTERN, 'Choose the arrival date and local time.'),
  })
  .superRefine((value, ctx) => {
    if (
      AIRPORT_PATTERN.test(value.departureAirportId) &&
      value.departureAirportId === value.arrivalAirportId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['arrivalAirportId'],
        message: 'Arrival must be a different airport from departure.',
      });
    }
  });

type FlightValues = z.infer<typeof flightSchema>;

const SUMMARY_FIELDS = [
  { field: 'flightNumber' as const, fieldId: 'flight-number', label: 'Flight number' },
  { field: 'departureAirportId' as const, fieldId: 'flight-departure-airport', label: 'Departure airport' },
  { field: 'arrivalAirportId' as const, fieldId: 'flight-arrival-airport', label: 'Arrival airport' },
  { field: 'departureLocal' as const, fieldId: 'flight-departure-time', label: 'Departure time' },
  { field: 'arrivalLocal' as const, fieldId: 'flight-arrival-time', label: 'Arrival time' },
];

/** Real duration label once both airports (and their zones) are known. */
function durationLabel(
  departureLocal: string,
  departureTimeZone: string | undefined,
  arrivalLocal: string,
  arrivalTimeZone: string | undefined,
): string | null {
  if (!departureTimeZone || !arrivalTimeZone) return null;
  const minutes = flightDurationMinutes(
    departureLocal,
    departureTimeZone,
    arrivalLocal,
    arrivalTimeZone,
  );
  return minutes === null ? null : formatDuration(minutes);
}

export interface FlightFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  flight?: OperatorFlight;
  onSaved: () => void;
}

/**
 * `YYYY-MM-DDTHH:mm` (exactly what the API stores) split into a DatePicker for
 * the day and a native time field in 5-minute steps for the clock. The combined
 * string is written back on every change, so the form value is unchanged.
 */
function LocalDateTimeField({
  id,
  label,
  ariaLabel,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  label: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  describedBy?: string;
}) {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/.exec(value);
  const date = match?.[1] ?? '';
  const time = match?.[2] ?? '00:00';

  const setDate = (next?: string) => {
    onChange(next ? `${next}T${time}` : '');
  };
  const setTime = (next: string) => {
    if (date) onChange(`${date}T${next}`);
  };

  return (
    <div className="flex flex-wrap items-start gap-2">
      <DatePicker
        label={label}
        id={`${id}-date`}
        name={`${id}-date`}
        value={date || undefined}
        onChange={setDate}
        invalid={invalid}
        className="min-w-48 flex-1"
      />
      <input
        id={id}
        type="time"
        step={300}
        aria-label={ariaLabel}
        value={date ? time : ''}
        onChange={(event) => setTime(event.target.value)}
        disabled={!date}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className="h-11 shrink-0 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}

/**
 * FLT-03 / FLT-05 / GEN-06: create or edit a flight with airport wall-clock
 * times. The API only accepts `YYYY-MM-DDTHH:mm` (exactly what the native
 * `datetime-local` input emits), and each picker shows its airport IANA zone.
 */
export function FlightFormDialog({
  open,
  onOpenChange,
  mode,
  flight,
  onSaved,
}: FlightFormDialogProps) {
  const [bannerError, setBannerError] = React.useState<string | null>(null);
  const bannerRef = React.useRef<HTMLDivElement>(null);

  const airportsQuery = useQuery({
    queryKey: ['reference', 'airports'],
    queryFn: () => fetchAllPages<AirportRow>('/api/airports'),
    staleTime: 5 * 60 * 1000,
  });

  const airportZones = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const airport of airportsQuery.data ?? []) {
      map.set(airport._id, airport.timeZone);
    }
    return map;
  }, [airportsQuery.data]);

  /**
   * A zone from the loaded airport list, or — in edit mode — the zone the
   * backend already stored for this flight, so the duration hint and the UTC
   * arrival check work before `/api/airports` finishes loading. The fallback
   * only applies while the airport is still the flight's original one.
   */
  const zoneFor = React.useCallback(
    (airportId: string, originalAirportId?: string, originalZone?: string): string | undefined =>
      airportZones.get(airportId) ??
      (mode === 'edit' && originalZone && airportId === originalAirportId ? originalZone : undefined),
    [airportZones, mode],
  );

  const defaults = React.useMemo<FlightValues>(
    () => ({
      flightNumber: flight?.flightNumber ?? '',
      departureAirportId: flight?.departureAirportId ?? '',
      arrivalAirportId: flight?.arrivalAirportId ?? '',
      departureLocal: flight?.departure.local ?? '',
      arrivalLocal: flight?.arrival.local ?? '',
    }),
    [flight],
  );

  const form = useForm<FlightValues>({
    resolver: zodResolver(flightSchema),
    mode: 'onTouched',
    defaultValues: defaults,
  });

  React.useEffect(() => {
    if (open) {
      form.reset(defaults);
      setBannerError(null);
    }
  }, [open, defaults, form]);

  React.useEffect(() => {
    if (bannerError) bannerRef.current?.focus();
  }, [bannerError]);

  const errors = form.formState.errors;
  const busy = form.formState.isSubmitting;
  // eslint-disable-next-line react-hooks/incompatible-library -- React Hook Form watch API
  const departureAirportId = form.watch('departureAirportId');
  const arrivalAirportId = form.watch('arrivalAirportId');
  const departureLocal = form.watch('departureLocal');
  const arrivalLocal = form.watch('arrivalLocal');

  const departureZone = zoneFor(
    departureAirportId,
    flight?.departureAirportId,
    flight?.departureTimeZone,
  );
  const arrivalZone = zoneFor(arrivalAirportId, flight?.arrivalAirportId, flight?.arrivalTimeZone);
  const localDuration = durationLabel(
    departureLocal,
    departureZone,
    arrivalLocal,
    arrivalZone,
  );

  const summaryErrors = SUMMARY_FIELDS.flatMap((entry) =>
    errors[entry.field]?.message ? [{ fieldId: entry.fieldId, label: entry.label }] : [],
  );

  const onSubmit = async (values: FlightValues) => {
    setBannerError(null);

    const departureZoneValue = zoneFor(
      values.departureAirportId,
      flight?.departureAirportId,
      flight?.departureTimeZone,
    );
    const arrivalZoneValue = zoneFor(
      values.arrivalAirportId,
      flight?.arrivalAirportId,
      flight?.arrivalTimeZone,
    );
    if (departureZoneValue && arrivalZoneValue) {
      if (
        !arrivalAfterDeparture(
          values.departureLocal,
          departureZoneValue,
          values.arrivalLocal,
          arrivalZoneValue,
        )
      ) {
        form.setError('arrivalLocal', {
          type: 'manual',
          message: 'Arrival must be after departure when both times are compared in UTC.',
        });
        return;
      }
    } else if (values.arrivalLocal <= values.departureLocal) {
      form.setError('arrivalLocal', {
        type: 'manual',
        message: 'Arrival must be after departure.',
      });
      return;
    }

    const payload: Record<string, string> =
      mode === 'create'
        ? {
            flightNumber: values.flightNumber.trim(),
            departureAirportId: values.departureAirportId,
            arrivalAirportId: values.arrivalAirportId,
            departureLocal: values.departureLocal,
            arrivalLocal: values.arrivalLocal,
          }
        : {};

    if (mode === 'edit' && flight) {
      if (values.flightNumber.trim() !== flight.flightNumber) {
        payload.flightNumber = values.flightNumber.trim();
      }
      if (values.departureAirportId !== flight.departureAirportId) {
        payload.departureAirportId = values.departureAirportId;
      }
      if (values.arrivalAirportId !== flight.arrivalAirportId) {
        payload.arrivalAirportId = values.arrivalAirportId;
      }
      if (values.departureLocal !== flight.departure.local) {
        payload.departureLocal = values.departureLocal;
      }
      if (values.arrivalLocal !== flight.arrival.local) {
        payload.arrivalLocal = values.arrivalLocal;
      }
      if (Object.keys(payload).length === 0) {
        toast.info('No changes to save.');
        onOpenChange(false);
        return;
      }
    }

    try {
      if (mode === 'create') {
        await apiFetch('/api/flights', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Flight created. Add cabins so travelers can book it.');
      } else {
        await apiFetch(`/api/flights/${flight?.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Flight updated.');
      }
      onSaved();
      onOpenChange(false);
    } catch (error) {
      const message = applyApiErrors(form, error);
      setBannerError(message);
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? 'Create a flight' : 'Edit flight'}</DialogTitle>
          <DialogDescription>
            Times are entered in each airport&apos;s local time zone and stored in UTC. Airports
            cannot be changed once a flight has any booking.
          </DialogDescription>
        </DialogHeader>

        <form className="flex flex-col gap-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormErrorSummary errors={summaryErrors} submitCount={form.formState.submitCount} />

          {bannerError ? (
            <Alert ref={bannerRef} tabIndex={-1} variant="destructive">
              <AlertTitle>Flight was not saved</AlertTitle>
              <AlertDescription>
                {bannerError}
                {bannerError.toLowerCase().includes('baggage') ? (
                  <>
                    {' '}
                    <Link className="font-medium underline underline-offset-2" href="/moderator/airline">
                      Set the baggage policy
                    </Link>
                    .
                  </>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="flight-number">Flight number</Label>
            <Input
              id="flight-number"
              className="font-mono uppercase"
              autoComplete="off"
              spellCheck={false}
              maxLength={20}
              placeholder="MS801"
              aria-invalid={Boolean(errors.flightNumber)}
              aria-describedby={errors.flightNumber ? 'flight-number-error' : undefined}
              {...form.register('flightNumber')}
            />
            {errors.flightNumber ? (
              <p id="flight-number-error" className="text-xs text-status-danger">
                {errors.flightNumber.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="flight-departure-airport">Departure airport</Label>
              <Controller
                control={form.control}
                name="departureAirportId"
                render={({ field }) => (
                  <AirportCombobox
                    id="flight-departure-airport"
                    value={field.value}
                    onChange={field.onChange}
                    ariaLabel="Departure airport"
                    placeholder="Select departure airport"
                  />
                )}
              />
              {errors.departureAirportId ? (
                <p id="flight-departure-airport-error" className="text-xs text-status-danger">
                  {errors.departureAirportId.message}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {departureZone ? `Local time zone: ${departureZone}` : 'Pick an airport first.'}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="flight-arrival-airport">Arrival airport</Label>
              <Controller
                control={form.control}
                name="arrivalAirportId"
                render={({ field }) => (
                  <AirportCombobox
                    id="flight-arrival-airport"
                    value={field.value}
                    onChange={field.onChange}
                    ariaLabel="Arrival airport"
                    placeholder="Select arrival airport"
                  />
                )}
              />
              {errors.arrivalAirportId ? (
                <p id="flight-arrival-airport-error" className="text-xs text-status-danger">
                  {errors.arrivalAirportId.message}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {arrivalZone ? `Local time zone: ${arrivalZone}` : 'Pick an airport first.'}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="flight-departure-time">Departure date &amp; local time</Label>
              <Controller
                control={form.control}
                name="departureLocal"
                render={({ field }) => (
                  <LocalDateTimeField
                    id="flight-departure-time"
                    label="Departure date"
                    ariaLabel="Departure local time"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.departureLocal)}
                    describedBy={
                      errors.departureLocal ? 'flight-departure-time-error' : 'flight-departure-zone'
                    }
                  />
                )}
              />
              {errors.departureLocal ? (
                <p id="flight-departure-time-error" className="text-xs text-status-danger">
                  {errors.departureLocal.message}
                </p>
              ) : (
                <p id="flight-departure-zone" className="text-xs text-muted-foreground">
                  {departureZone ?? 'Departure airport time zone'}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="flight-arrival-time">Arrival date &amp; local time</Label>
              <Controller
                control={form.control}
                name="arrivalLocal"
                render={({ field }) => (
                  <LocalDateTimeField
                    id="flight-arrival-time"
                    label="Arrival date"
                    ariaLabel="Arrival local time"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.arrivalLocal)}
                    describedBy={
                      errors.arrivalLocal ? 'flight-arrival-time-error' : 'flight-arrival-zone'
                    }
                  />
                )}
              />
              {errors.arrivalLocal ? (
                <p id="flight-arrival-time-error" className="text-xs text-status-danger">
                  {errors.arrivalLocal.message}
                </p>
              ) : (
                <p id="flight-arrival-zone" className="text-xs text-muted-foreground">
                  {arrivalZone ?? 'Arrival airport time zone'}
                </p>
              )}
            </div>
          </div>

          {localDuration ? (
            <p className="rounded-lg border border-border bg-surface-subtle/40 px-3 py-2 text-xs text-muted-foreground">
              Flight time: <span className="font-medium text-foreground">{localDuration}</span>.
              each airport clock is read in its own time zone and compared in UTC.
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy
                ? mode === 'create'
                  ? 'Creating flight…'
                  : 'Saving flight…'
                : mode === 'create'
                  ? 'Create flight'
                  : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

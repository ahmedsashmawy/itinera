'use client';

import * as React from 'react';
import { Check as CheckIcon, Info as InfoIcon, Users as UsersIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PickerField } from './picker-field';
import { PickerSurface } from './picker-surface';
import { Stepper } from './stepper';

export type CabinClass = 'economy' | 'premium_economy' | 'business' | 'first';

export interface TravellersValue {
  adults: number;
  children: number;
  infants: number;
  cabin: CabinClass;
}

export interface TravellersPickerProps {
  value: TravellersValue;
  onChange: (value: TravellersValue) => void;
  /** Cabin cards. Hotels pass `false` (with `hideInfants`). Defaults to true. */
  showCabin?: boolean;
  /** Hide the infants row entirely. */
  hideInfants?: boolean;
  /** Seat cap for adults + children. Infants sit on laps. Defaults to 9. */
  maxTotal?: number;
  /** Noun for the capacity rule: "seats" on flights, "guests" on hotels. */
  capacityNoun?: string;
  label?: string;
  appearance?: 'bar' | 'field';
  /** Controlled open state; omit to let the picker manage its own. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  className?: string;
  /** Marks the trigger invalid and links it to a visible error message. */
  invalid?: boolean;
  describedBy?: string;
}

const CABIN_OPTIONS: ReadonlyArray<{ value: CabinClass; label: string; description: string }> = [
  { value: 'economy', label: 'Economy', description: 'Standard seat' },
  { value: 'premium_economy', label: 'Premium economy', description: 'More legroom' },
  { value: 'business', label: 'Business', description: 'Lie-flat on long haul' },
  { value: 'first', label: 'First', description: 'Private suite' },
];

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function TravellerRow({
  name,
  description,
  children,
}: {
  name: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-4 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-foreground">{name}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </div>
      {children}
    </div>
  );
}

/**
 * `DESIGN.md` "Travellers + cabin": steppers with the seat/ratio rules and a
 * cabin radio group, opened through `PickerSurface` and triggered by a
 * `PickerField`. Hotels reuse it with `showCabin={false} hideInfants`.
 */
export function TravellersPicker({
  value,
  onChange,
  showCabin = true,
  hideInfants = false,
  maxTotal = 9,
  capacityNoun = 'seats',
  label = 'Travelers',
  appearance = 'field',
  open,
  onOpenChange,
  disabled = false,
  className,
  invalid = false,
  describedBy,
}: TravellersPickerProps) {
  const reactId = React.useId();
  const cabinLabelId = `${reactId}-cabin-label`;
  const cabinRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const controlled = open !== undefined;
  const surfaceOpen = controlled ? open : uncontrolledOpen;

  const handleOpenChange = (next: boolean) => {
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const update = (patch: Partial<TravellersValue>) => onChange({ ...value, ...patch });

  const seats = value.adults + value.children;
  const travellerCount = seats + (hideInfants ? 0 : value.infants);
  const cabinOption = CABIN_OPTIONS.find((option) => option.value === value.cabin) ?? CABIN_OPTIONS[0];

  // The count is the headline; cabin and the age split share the quieter line,
  // so the summary fits a narrow search-bar segment without truncating.
  const ages = [
    pluralize(value.adults, 'adult', 'adults'),
    ...(value.children > 0 ? [pluralize(value.children, 'child', 'children')] : []),
    ...(!hideInfants && value.infants > 0 ? [pluralize(value.infants, 'infant', 'infants')] : []),
  ].join(', ');
  const hint = showCabin ? `${cabinOption.label} · ${ages}` : ages;

  const valueText = pluralize(travellerCount, 'traveler', 'travelers');

  const handleAdults = (adults: number) => {
    update({ adults, infants: Math.min(value.infants, adults) });
  };

  const selectCabin = (cabin: CabinClass) => update({ cabin });

  const cabinActiveIndex = Math.max(
    0,
    CABIN_OPTIONS.findIndex((option) => option.value === value.cabin),
  );

  const handleCabinKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (index + 1) % CABIN_OPTIONS.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (index - 1 + CABIN_OPTIONS.length) % CABIN_OPTIONS.length;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = CABIN_OPTIONS.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    cabinRefs.current[nextIndex]?.focus();
    selectCabin(CABIN_OPTIONS[nextIndex].value);
  };

  // Only limits a user can run into are explained here; the adult minimum is
  // carried by the disabled − button's reason instead of a permanent note.
  const limitNote =
    seats >= maxTotal ? `Maximum ${maxTotal} ${capacityNoun} per booking` : null;

  return (
    <PickerSurface
      open={surfaceOpen}
      onOpenChange={handleOpenChange}
      trigger={
        <PickerField
          label={label}
          value={valueText}
          hint={hint}
          icon={<UsersIcon />}
          appearance={appearance}
          disabled={disabled}
          invalid={invalid}
          describedBy={describedBy}
          className={className}
        />
      }
      title={label}
      className="w-[min(22rem,calc(100vw-2rem))]"
      footer={
        <>
          <span className="text-xs text-muted-foreground">
            {seats} of {maxTotal} {capacityNoun}
          </span>
          <Button type="button" variant="default" onClick={() => handleOpenChange(false)}>
            Done
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="divide-y divide-border">
          <TravellerRow name="Adults" description="Age 12+ · at least one adult">
            <Stepper
              label="Adults"
              value={value.adults}
              min={1}
              max={maxTotal - value.children}
              onChange={handleAdults}
              description="At least one adult is required. Use the arrow keys to change."
              decrementDisabledReason="At least one adult is required"
              incrementDisabledReason={`Maximum ${maxTotal} ${capacityNoun} per booking`}
            />
          </TravellerRow>
          <TravellerRow name="Children" description="Age 2–11">
            <Stepper
              label="Children"
              value={value.children}
              min={0}
              max={maxTotal - value.adults}
              onChange={(children) => update({ children })}
              incrementDisabledReason={`Maximum ${maxTotal} ${capacityNoun} per booking`}
            />
          </TravellerRow>
          {hideInfants ? null : (
            <TravellerRow name="Infants" description="Under 2, on a lap">
              <Stepper
                label="Infants"
                value={value.infants}
                min={0}
                max={value.adults}
                onChange={(infants) => update({ infants })}
                incrementDisabledReason="One infant per adult. Add another adult for more."
              />
            </TravellerRow>
          )}
        </div>
        {!hideInfants && value.infants > 0 && value.infants >= value.adults ? (
          <p className="text-xs leading-5 text-muted-foreground">
            One infant per adult. Add another adult for more infants.
          </p>
        ) : null}

        {limitNote ? (
          <p className="flex items-start gap-1.5 text-xs leading-5 text-muted-foreground">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>{limitNote}</span>
          </p>
        ) : null}

        {showCabin ? (
          <div className="flex flex-col gap-2">
            <span id={cabinLabelId} className="text-sm font-medium text-foreground">
              Cabin
            </span>
            <div role="radiogroup" aria-labelledby={cabinLabelId} className="grid grid-cols-2 gap-2">
              {CABIN_OPTIONS.map((option, index) => {
                const selected = option.value === value.cabin;
                return (
                  <button
                    key={option.value}
                    ref={(node) => {
                      cabinRefs.current[index] = node;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={index === cabinActiveIndex ? 0 : -1}
                    onClick={() => selectCabin(option.value)}
                    onKeyDown={(event) => handleCabinKeyDown(event, index)}
                    className={cn(
                      'relative flex min-h-16 flex-col justify-center gap-0.5 rounded-xl border p-3 text-left transition-colors duration-150 [transition-timing-function:var(--ease-out)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      selected
                        ? 'border-primary bg-surface-subtle ring-1 ring-primary'
                        : 'border-input bg-card hover:bg-surface-subtle',
                    )}
                  >
                    <span className="text-sm font-medium text-foreground">{option.label}</span>
                    <span className="text-xs text-muted-foreground">{option.description}</span>
                    {selected ? (
                      <CheckIcon
                        aria-hidden="true"
                        className="absolute right-2 top-2 size-4 text-accent-strong"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </PickerSurface>
  );
}

'use client';

import * as React from 'react';
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  parsePhoneNumber,
  type Country,
} from 'react-phone-number-input';
import PhoneInput from 'react-phone-number-input/input';
import { CaretDownIcon, CheckIcon, PhoneIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { CountryFlag } from './country-flag';
import { PickerSurface } from './picker-surface';
import { SearchList, getRegionName, normalizeSearchText } from './location-pickers';

interface PhoneCountryOption {
  code: Country;
  name: string;
  /** `+20`-style country calling code. */
  callingCode: string;
  search: string;
}

const PHONE_COUNTRIES: PhoneCountryOption[] = getCountries()
  .map((code) => {
    const name = getRegionName(code);
    const callingCode = `+${getCountryCallingCode(code)}`;
    return { code, name, callingCode, search: normalizeSearchText(`${name} ${code} ${callingCode}`) };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const phoneCountryKey = (option: PhoneCountryOption) => option.code;
const phoneCountrySearch = (option: PhoneCountryOption) => option.search;

const SUPPORTED_COUNTRIES = new Set<string>(getCountries());

function toCountry(code: string | undefined): Country | undefined {
  if (!code) return undefined;
  const normalized = code.trim().toUpperCase();
  return SUPPORTED_COUNTRIES.has(normalized) ? (normalized as Country) : undefined;
}

function countryFromValue(value: string | undefined): Country | undefined {
  if (!value) return undefined;
  try {
    return parsePhoneNumber(value)?.country;
  } catch {
    return undefined;
  }
}

export interface PhoneFieldProps {
  label: string;
  /** Phone number in E.164 format (e.g. `+201012345678`). */
  value?: string;
  onChange: (e164?: string) => void;
  /** ISO 3166-1 alpha-2 code used to format a national number. */
  defaultCountry?: string;
  invalid?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  className?: string;
}

/**
 * `DESIGN.md` "Phone": one field made of a compact country button (flag + calling
 * code) that opens a `PickerSurface` country menu, a divider and the national
 * number input. The input is `react-phone-number-input` headless (formats as you
 * type, emits E.164); validity is checked on blur.
 */
export function PhoneField({
  label,
  value,
  onChange,
  defaultCountry = 'EG',
  invalid = false,
  error,
  disabled = false,
  id,
  name,
  className,
}: PhoneFieldProps) {
  const reactId = React.useId();
  const fieldId = id ?? `${reactId}-phone`;
  const errorId = `${fieldId}-error`;
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const valueCountry = countryFromValue(value);
  const [pickedCountry, setPickedCountry] = React.useState<Country | undefined>(undefined);
  const country = pickedCountry ?? valueCountry ?? toCountry(defaultCountry) ?? 'EG';

  const [open, setOpen] = React.useState(false);
  const [blurredInvalid, setBlurredInvalid] = React.useState(false);

  const showInvalid = invalid || blurredInvalid;
  const callingCode = `+${getCountryCallingCode(country)}`;
  const countryName = getRegionName(country);

  const isSelected = React.useCallback(
    (option: PhoneCountryOption) => option.code === country,
    [country],
  );

  const handleBlur = () => {
    if (!value) {
      setBlurredInvalid(false);
      return;
    }
    setBlurredInvalid(!isValidPhoneNumber(value));
  };

  return (
    <div className={cn('flex flex-col', className)}>
      <label htmlFor={fieldId} className="mb-1.5 text-sm font-medium text-foreground">
        {label}
      </label>
      <div
        className={cn(
          'flex h-12 items-stretch overflow-hidden rounded-lg border border-input bg-card transition-[border-color,box-shadow] duration-150 [transition-timing-function:var(--ease-out)] focus-within:ring-2 focus-within:ring-ring',
          showInvalid && 'border-destructive ring-1 ring-destructive',
          disabled && 'cursor-not-allowed opacity-55',
        )}
      >
        <PickerSurface
          tall
          open={open}
          onOpenChange={setOpen}
          title="Country"
          className="w-[min(24rem,calc(100vw-2rem))]"
          initialFocusRef={searchInputRef}
          trigger={
            <button
              type="button"
              disabled={disabled}
              aria-label={`Country: ${countryName}`}
              className="flex h-full shrink-0 items-center gap-1.5 rounded-l-lg bg-transparent pl-3 pr-2 text-base outline-none transition-colors duration-150 hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed"
            >
              <CountryFlag code={country} />
              <span className="font-medium tabular-nums text-muted-foreground">{callingCode}</span>
              <CaretDownIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
            </button>
          }
        >
          <SearchList
            items={PHONE_COUNTRIES}
            getKey={phoneCountryKey}
            getSearchText={phoneCountrySearch}
            isSelected={isSelected}
            onSelect={(option) => {
              setPickedCountry(option.code);
              setOpen(false);
            }}
            renderOption={(option, isChosen) => (
              <>
                <CountryFlag code={option.code} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                  {option.name}
                </span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                  {option.callingCode}
                </span>
                {isChosen ? (
                  <CheckIcon
                    aria-hidden="true"
                    weight="bold"
                    className="size-4 shrink-0 text-primary"
                  />
                ) : null}
              </>
            )}
            searchLabel="Search countries"
            searchPlaceholder="Search countries..."
            listLabel="Country"
            emptyLabel="No matching countries."
            inputRef={searchInputRef}
          />
        </PickerSurface>
        <span aria-hidden="true" className="my-2.5 w-px shrink-0 bg-border" />
        <PhoneIcon
          aria-hidden="true"
          className="ml-3 size-4 shrink-0 self-center text-muted-foreground"
        />
        <PhoneInput
          id={fieldId}
          name={name}
          country={country}
          value={value}
          onChange={onChange}
          onBlur={handleBlur}
          disabled={disabled}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          aria-invalid={showInvalid || undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder="Phone number"
          className="h-full w-full min-w-0 bg-transparent pl-2 pr-3 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
      </div>
      {error ? (
        <p id={errorId} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

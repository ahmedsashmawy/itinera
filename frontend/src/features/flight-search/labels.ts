import type { CabinClass } from './types';

export const CABIN_CLASS_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
};

export function cabinClassLabel(value: string): string {
  return CABIN_CLASS_LABELS[value as CabinClass] ?? value.replaceAll('_', ' ');
}

export const PASSENGER_TYPE_LABELS = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
} as const;

export const PASSENGER_TYPE_HINTS = {
  adult: '12 years and older',
  child: '2 to 11 years',
  infant: 'Under 2 years · 10% fare · no seat',
} as const;

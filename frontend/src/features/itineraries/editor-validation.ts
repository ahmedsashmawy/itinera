import { z } from 'zod';
import { BUDGET_CATEGORIES } from './types';

/** ITN-05: `GET /api/reference/cities` supplies `cityId`; notes are optional. */
export const daySchema = z.object({
  cityId: z.string().min(1, 'Choose the city for this day.'),
  notes: z.string().trim().max(2000, 'Notes are at most 2000 characters.').optional(),
});

export type DayValues = z.infer<typeof daySchema>;

export const TRANSPORT_MODES = [
  'Flight',
  'Train',
  'Bus',
  'Car',
  'Ferry',
  'Other',
] as const;

/**
 * ITN-10: `name` and `description` are required by the backend DTO; `time`,
 * `cost` and `currency` are optional and blank ones are omitted from the body.
 */
export const activitySchema = z
  .object({
    name: z.string().trim().min(1, 'Give the activity a name.').max(120, 'At most 120 characters.'),
    description: z.string().trim().max(2000, 'At most 2000 characters.'),
    time: z
      .string()
      .trim()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time such as 09:30.')
      .optional()
      .or(z.literal('')),
    cost: z
      .string()
      .trim()
      .regex(/^\d+(\.\d{1,2})?$/, 'Enter a positive amount with at most two decimals.')
      .optional()
      .or(z.literal('')),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, 'Pick a three-letter currency.')
      .optional()
      .or(z.literal('')),
  })
  .refine(
    (value) => !value.cost || Boolean(value.currency),
    { path: ['currency'], message: 'Pick the currency for this cost.' },
  );

export type ActivityValues = z.infer<typeof activitySchema>;

/** ITN-14: one budget entry per category per day, integer minor units. */
export const budgetSchema = z.object({
  category: z.enum(BUDGET_CATEGORIES),
  amount: z
    .string()
    .trim()
    .min(1, 'Enter an amount.')
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a positive amount with at most two decimals.'),
  currency: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, 'Pick a three-letter currency.'),
});

export type BudgetValues = z.infer<typeof budgetSchema>;

/** ITN-16: intercity transport belongs to one day and two cities. */
export const transportSchema = z
  .object({
    mode: z.string().trim().min(1, 'Choose how you travel.').max(50, 'At most 50 characters.'),
    fromCityId: z.string().min(1, 'Choose the departure city.'),
    toCityId: z.string().min(1, 'Choose the arrival city.'),
    amount: z
      .string()
      .trim()
      .min(1, 'Enter an amount.')
      .regex(/^\d+(\.\d{1,2})?$/, 'Enter a positive amount with at most two decimals.'),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/, 'Pick a three-letter currency.'),
    dayId: z.string().min(1, 'Choose the day this leg belongs to.'),
  })
  .refine((value) => value.fromCityId !== value.toCityId, {
    path: ['toCityId'],
    message: 'The arrival city must differ from the departure city.',
  });

export type TransportValues = z.infer<typeof transportSchema>;

/** One message per field, keyed by the field a Zod issue points at. */
export type FieldMessages<K extends string = string> = Partial<Record<K, string>>;

/**
 * GEN-02: turn a failed `safeParse` into the first message for each field, so
 * the inline editors can show it under that field instead of in a toast.
 */
export function fieldMessages<K extends string>(error: z.ZodError): FieldMessages<K> {
  const messages: FieldMessages<K> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '') as K;
    if (field && messages[field] === undefined) messages[field] = issue.message;
  }
  return messages;
}

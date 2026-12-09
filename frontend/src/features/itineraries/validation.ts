import { z } from 'zod';
import { isIsoDate } from './dates';

export const MAX_COUNTRIES = 20;

/** ITN-01: title <= 100, a real start date and at least one country code. */
export const itineraryMetaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Give the itinerary a title.')
    .max(100, 'Keep the title to 100 characters.'),
  startDate: z.string().refine(isIsoDate, 'Choose a valid start date.'),
  countries: z
    .array(z.string())
    .refine(
      (codes) => codes.filter(Boolean).length > 0,
      'Add at least one country to the route.',
    )
    .refine(
      (codes) => codes.filter(Boolean).length <= MAX_COUNTRIES,
      `Keep the route to ${MAX_COUNTRIES} countries or fewer.`,
    ),
  visibility: z.enum(['private', 'public']),
});

export type ItineraryMetaValues = z.infer<typeof itineraryMetaSchema>;

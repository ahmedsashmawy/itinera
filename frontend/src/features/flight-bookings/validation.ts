import { z } from 'zod';
import { expectedPassengerType, parseCalendarDate } from './pricing';
import type { PassengerType } from './types';

export interface PassengerFormPassenger {
  name: string;
  dob: string;
  passengerType: PassengerType;
  passportNo: string;
  extraBags: Array<{ weightKg: number }>;
}

export interface PassengerFormValues {
  passengers: PassengerFormPassenger[];
}

export interface PassengerSchemaOptions {
  localDepartureDate: string;
  maxBagKg: number;
  maxExtraBags: number;
}

/**
 * `FLT-19`: the same bounds the completion DTO enforces, plus the `FLT-12`
 * date-of-birth-to-type check so a passenger is never rejected after a hold
 * already took their seat.
 */
export function buildPassengerSchema(options: PassengerSchemaOptions) {
  const { localDepartureDate, maxBagKg, maxExtraBags } = options;

  const passenger = z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Enter the full name (2 to 80 characters).')
        .max(80, 'Use at most 80 characters.'),
      dob: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date of birth.')
        .refine((value) => parseCalendarDate(value) !== null, 'Enter a real date of birth.'),
      passengerType: z.enum(['adult', 'child', 'infant']),
      passportNo: z
        .string()
        .trim()
        .min(3, 'Enter a passport or ID number (3 to 20 characters).')
        .max(20, 'Use at most 20 characters.'),
      extraBags: z
        .array(
          z.object({
            weightKg: z
              .number()
              .int('Use whole kilograms.')
              .min(1, 'Each bag must weigh at least 1 kg.')
              .max(maxBagKg, `Each bag may weigh at most ${maxBagKg} kg.`),
          }),
        )
        .max(maxExtraBags, `At most ${maxExtraBags} extra bags per passenger.`),
    })
    .superRefine((value, ctx) => {
      // The field-level checks already reject a malformed date; from here the
      // only way to be ageless is a date after the departure itself.
      if (parseCalendarDate(value.dob) === null) return;
      const expected = expectedPassengerType(value.dob, localDepartureDate);
      if (expected === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dob'],
          message: 'Date of birth cannot be after the departure date.',
        });
        return;
      }
      if (expected !== value.passengerType) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dob'],
          message: `This date of birth makes the passenger a ${expected} on ${localDepartureDate}.`,
        });
      }
    });

  return z.object({
    passengers: z.array(passenger).min(1).max(9),
  });
}

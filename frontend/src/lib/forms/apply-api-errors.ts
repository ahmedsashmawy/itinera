import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form';
import { ApiRequestError } from '../api/types';

/**
 * GEN-02: Map backend `VALIDATION_FAILED` `details: [{ field, issue }]` onto
 * exact React Hook Form fields so inline recovery messages appear next to
 * the failing inputs. Returns the summary message for banner/toast display.
 */
export function applyApiErrors<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>,
  error: unknown,
): string {
  if (!(error instanceof ApiRequestError)) {
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  }

  let mappedCount = 0;
  for (const detail of error.details) {
    if (typeof detail.field === 'string' && typeof detail.issue === 'string') {
      form.setError(detail.field as FieldPath<TFieldValues>, {
        type: 'server',
        message: detail.issue,
      });
      mappedCount += 1;
    }
  }

  if (mappedCount > 0 && !error.message) {
    return 'Please review the highlighted fields and try again.';
  }

  return error.message;
}

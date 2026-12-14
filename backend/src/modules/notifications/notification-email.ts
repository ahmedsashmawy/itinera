import { NotificationType } from '../../database/schemas/notification.schema';
import { formatMinor } from '../reference/currency.math';

export interface RenderedNotificationEmail {
  subject: string;
  text: string;
}

const TYPE_SUBJECTS: Record<NotificationType, string> = {
  booking_confirmed: 'Your booking is confirmed',
  booking_cancelled: 'Your booking was cancelled',
  refund_issued: 'Your refund is on its way',
  schedule_changed: 'Your flight schedule changed',
  account_suspended: 'Your account has been suspended',
  provider_deactivated: 'A provider you booked with was deactivated',
};

const INTRO: Record<NotificationType, string> = {
  booking_confirmed: 'Good news: your payment went through and the booking is Confirmed.',
  booking_cancelled: 'The booking below was cancelled. Any refund follows the applicable policy.',
  refund_issued: 'A refund has been issued for the booking below.',
  schedule_changed: 'A flight you booked has a new schedule. Please review it.',
  account_suspended:
    'An administrator suspended this account. You cannot sign in while it is suspended; existing bookings stay valid.',
  provider_deactivated:
    'An airline or hotel you booked with was deactivated. Your Confirmed bookings remain valid.',
};

/** One sentence per fixed type and only the payload keys modules.md 8 allows. */
const LOCAL_INSTANT = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * GEN-06: an instant is shown as the wall clock it was written in, never
 * converted, so a flight's new departure reads in its airport's local time:
 * `2026-12-20T14:30:00+02:00` -> `2026-12-20 14:30 (UTC+02:00)`. A plain date
 * (a hotel check-in) or any other value is shown as given.
 */
export function formatEffectiveDate(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const match = LOCAL_INSTANT.exec(value);
  if (!match) return value;
  const [, date, time, offset] = match;
  return `${date} ${time} (${offset === 'Z' ? 'UTC' : `UTC${offset}`})`;
}

export function renderNotificationEmail(
  type: NotificationType,
  payload: Record<string, unknown>,
  recipientName: string,
  platformCurrency = 'USD',
): RenderedNotificationEmail {
  const lines = [`Hello ${recipientName},`, '', INTRO[type]];

  const formattedAmount =
    typeof payload.amountMinor === 'number' && Number.isSafeInteger(payload.amountMinor)
      ? formatMinor(payload.amountMinor, platformCurrency)
      : payload.amountMinor;

  const labelled: Array<[string, unknown]> = [
    ['Reference', payload.reference],
    ['Booking type', payload.bookingType],
    ['Booking id', payload.bookingId],
    ['Status', payload.status],
    ['Amount', formattedAmount],
    ['Effective date', formatEffectiveDate(payload.effectiveDate)],
  ];
  const facts = labelled.filter(([, value]) => value !== undefined && value !== null);
  if (facts.length) {
    lines.push('');
    for (const [label, value] of facts) lines.push(`${label}: ${String(value)}`);
  }

  lines.push('', 'You can see this and your other notifications in the app.', '');
  lines.push('The Travel Planning & Booking Platform');
  return { subject: TYPE_SUBJECTS[type], text: lines.join('\n') };
}

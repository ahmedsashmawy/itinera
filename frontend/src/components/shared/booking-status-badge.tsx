import { KiboStatus } from '@/components/kibo/status';
import { bookingStatusLabel } from '@/lib/format/labels';

const STATUS_DISPLAY: Record<
  string,
  { tone: 'neutral' | 'confirmed' | 'pending' | 'danger' }
> = {
  pending_payment: { tone: 'pending' },
  confirmed: { tone: 'confirmed' },
  completed: { tone: 'neutral' },
  cancelled: { tone: 'danger' },
  expired: { tone: 'danger' },
  scheduled: { tone: 'confirmed' },
  departed: { tone: 'neutral' },
  available: { tone: 'confirmed' },
  booked: { tone: 'pending' },
  blocked: { tone: 'danger' },
};

/**
 * GEN-11 / HTL-08: Translates snake_case wire statuses into readable semantic badges.
 */
export function BookingStatusBadge({ status }: { status: string }) {
  const entry = STATUS_DISPLAY[status] ?? { tone: 'neutral' as const };
  return <KiboStatus label={bookingStatusLabel(status)} tone={entry.tone} />;
}

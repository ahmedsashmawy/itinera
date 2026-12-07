import { KiboStatus } from '@/components/kibo/status';

const STATUS_DISPLAY: Record<
  string,
  { label: string; tone: 'neutral' | 'confirmed' | 'pending' | 'danger' }
> = {
  pending_payment: { label: 'Pending payment', tone: 'pending' },
  confirmed: { label: 'Confirmed', tone: 'confirmed' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  expired: { label: 'Expired', tone: 'danger' },
  scheduled: { label: 'Scheduled', tone: 'confirmed' },
  departed: { label: 'Departed', tone: 'neutral' },
  available: { label: 'Available', tone: 'confirmed' },
  booked: { label: 'Booked', tone: 'pending' },
  blocked: { label: 'Blocked', tone: 'danger' },
};

/**
 * GEN-11 / HTL-08: Translates snake_case wire statuses into readable semantic badges.
 */
export function BookingStatusBadge({ status }: { status: string }) {
  const entry = STATUS_DISPLAY[status] ?? {
    label: status.replaceAll('_', ' '),
    tone: 'neutral' as const,
  };
  return <KiboStatus label={entry.label} tone={entry.tone} />;
}

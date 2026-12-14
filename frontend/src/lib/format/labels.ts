/**
 * Domain values arrive as stable machine strings; users read the product's own
 * names instead. One map per vocabulary so the table, badges and summary agree.
 */
const ROLE_LABELS: Record<string, string> = {
  user: 'Traveler',
  moderator: 'Moderator',
  admin: 'Administrator',
};

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
};

const PROVIDER_TYPE_LABELS: Record<string, string> = {
  airline: 'Airline',
  hotel: 'Hotel',
};

const BOOKING_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  completed: 'Completed',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

function label(map: Record<string, string>, value: string | undefined | null): string {
  if (!value) return '—';
  return map[value] ?? value.replaceAll('_', ' ');
}

export const roleLabel = (value: string) => label(ROLE_LABELS, value);
export const accountStatusLabel = (value: string) => label(ACCOUNT_STATUS_LABELS, value);
export const providerTypeLabel = (value?: string | null) => label(PROVIDER_TYPE_LABELS, value);
export const bookingStatusLabel = (value: string) => label(BOOKING_STATUS_LABELS, value);
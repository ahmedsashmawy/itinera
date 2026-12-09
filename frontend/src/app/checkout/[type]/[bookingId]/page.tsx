import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/ssr';
import { CheckoutWithData } from '@/features/payments/booking-checkout-panel';
import {
  toCheckoutBooking,
  type CheckoutBooking,
  type CheckoutPolicies,
} from '@/features/payments/checkout-types';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath } from '@/lib/auth/safe-next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Booking checkout',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

const objectId = /^[0-9a-f]{24}$/;

export default async function CheckoutPage(props: PageProps<'/checkout/[type]/[bookingId]'>) {
  const [{ type, bookingId }, query] = await Promise.all([props.params, props.searchParams]);
  if ((type !== 'flight' && type !== 'hotel') || !objectId.test(bookingId)) notFound();

  const checkoutPath = `/checkout/${type}/${bookingId}`;
  const paymentId = typeof query.paymentId === 'string' && objectId.test(query.paymentId)
    ? query.paymentId
    : undefined;
  const returnPath = paymentId ? `${checkoutPath}?paymentId=${paymentId}` : checkoutPath;

  // Stripe adds its own intent identifiers on a redirect. Only our payment ID is
  // needed to resume confirmation or to come back here after logging in.
  if ('payment_intent_client_secret' in query || 'payment_intent' in query ||
      'redirect_status' in query || ('paymentId' in query && !paymentId)) {
    redirect(returnPath);
  }

  const loginPath = `/login?next=${encodeURIComponent(returnPath)}`;
  const [session, booking, policies] = await Promise.all([
    serverApiFetch<UserProfile>('/api/auth/me'),
    serverApiFetch<CheckoutBooking>(`/api/${type}-bookings/${bookingId}`),
    serverApiFetch<CheckoutPolicies>(`/api/bookings/${type}/${bookingId}/policies`),
  ]);

  if (session.status === 401 || session.status === 403) redirect(loginPath);
  if (!session.ok || !session.data) throw new Error('Unable to load checkout session.');
  if (session.data.mustChangePassword) redirect('/change-password');
  if (session.data.role !== 'user') {
    redirect(roleHomePath(session.data.role, session.data.providerType));
  }
  if (booking.status === 401 || policies.status === 401) redirect(loginPath);
  if (booking.status === 404 || booking.status === 403) notFound();
  if (!booking.ok || !booking.data) throw new Error('Unable to load booking.');
  if (policies.status === 403) notFound();
  if (booking.data.status === 'pending_payment' && !policies.ok && policies.status !== 404) {
    throw new Error('Unable to load booking policies.');
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="space-y-3">
        <Link
          href={`/bookings/${type === 'flight' ? 'flights' : 'hotels'}/${bookingId}`}
          className="inline-flex min-h-10 items-center gap-2 rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeftIcon aria-hidden="true" size={16} />
          Booking details
        </Link>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {type === 'flight' ? 'Flight checkout' : 'Hotel checkout'}
        </h1>
      </header>
      <CheckoutWithData
        key={checkoutPath}
        bookingType={type}
        bookingId={bookingId}
        booking={toCheckoutBooking(booking.data)}
        policies={policies.data}
      />
    </div>
  );
}

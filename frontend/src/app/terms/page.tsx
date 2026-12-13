import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Terms of Service',
};

/**
 * Demo copy for the course submission. The platform does not process real
 * payments (Stripe test mode only); replace before any production use.
 */
export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <Card>
        <CardHeader>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Terms of Service</h1>
          <CardDescription>
            Demo terms for the Itinera course submission. These explain how this workspace behaves; they are not a commercial contract.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 text-sm leading-relaxed text-muted-foreground">
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Accounts</h2>
            <p>
              You are responsible for the accuracy of your account details. Suspended accounts cannot sign in but keep their bookings and visible content; deactivated accounts are hidden from the community.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Bookings and holds</h2>
            <p>
              A flight seat or hotel room is held for ten minutes while you enter booking details. A hold is not a confirmed booking. Fares and policies are set by the airline or hotel moderator for that provider.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Payments</h2>
            <p>
              Itinera is a demonstration project. Payments and refunds run through Stripe in test mode; no real payment is taken. Cancellation refunds follow the provider&apos;s published cancellation tiers.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Content</h2>
            <p>
              You keep responsibility for the itineraries, stories, comments and reviews you publish. Public itineraries are read-only for other travellers; moderators and administrators may hide content that breaches the project rules.
            </p>
          </section>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link href="/register">Back to registration</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/privacy">Privacy policy</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

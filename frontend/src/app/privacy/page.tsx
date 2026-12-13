import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Privacy Policy',
};

/**
 * Demo copy for the course submission. Describes the data this workspace
 * actually stores; replace with reviewed legal copy before production use.
 */
export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <Card>
        <CardHeader>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Privacy Policy</h1>
          <CardDescription>
            Demo privacy notice for the Itinera course submission, describing what this workspace stores and why.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 text-sm leading-relaxed text-muted-foreground">
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">What we store</h2>
            <p>
              Your profile and preferences, flight and hotel bookings, itineraries and budgets, and any stories, comments, likes or reviews you publish. Moderators and administrators can inspect the content they manage.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Cookies and local storage</h2>
            <p>
              The <code className="font-mono text-xs">itinera-theme</code> cookie remembers your light, dark or system appearance. Session credentials are kept in cookies, not in local or session storage. Recently chosen airports are remembered in a cookie to speed up search.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Payments</h2>
            <p>
              Checkout is handled by Stripe in test mode. This is a demonstration environment and no real payment is taken.
            </p>
          </section>
          <section className="flex flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-foreground">Your controls</h2>
            <p>
              You can edit your profile and currency, change your password, and keep itineraries private. Deactivated accounts are hidden from public views. Contact the project team through your course channel about data in this demo workspace.
            </p>
          </section>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link href="/register">Back to registration</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/terms">Terms of Service</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

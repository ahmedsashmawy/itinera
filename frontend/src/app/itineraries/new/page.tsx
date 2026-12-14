import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft as CaretLeftIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { NewItineraryForm } from '@/features/itineraries/components/new-itinerary-form';
import { todayIso } from '@/features/itineraries/dates';
import { loadCountries, requireItineraryUser } from '@/features/itineraries/server-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New itinerary',
};

export default async function NewItineraryPage() {
  const [, countries] = await Promise.all([
    requireItineraryUser('/itineraries/new'),
    loadCountries(),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 self-start">
          <Link href="/itineraries">
            <CaretLeftIcon data-icon="inline-start" aria-hidden="true" />
            Back to my itineraries
          </Link>
        </Button>
        <h1 className="font-display text-3xl font-semibold text-foreground">New itinerary</h1>
        <p className="max-w-xl text-sm text-muted-foreground">
          Set the shape of the trip first. Days, activities, budgets and bookings are added in the
          editor. New itineraries stay private until you publish them.
        </p>
      </div>

      {countries.length === 0 ? (
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>Countries could not load</AlertTitle>
          <AlertDescription>
            The reference service is unavailable, so the country list is empty. Try again once the
            backend is reachable.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
          <NewItineraryForm countries={countries} defaultStartDate={todayIso()} />
        </div>
      )}
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft as ArrowLeftIcon, TriangleAlert as WarningIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { serverApiFetch } from '@/lib/api/server';
import { requireAdmin } from '@/features/admin/server-auth';
import { CityGroupTimeline } from '@/features/itineraries/components/city-group-timeline';
import { DisplayCurrencyProvider } from '@/features/itineraries/components/display-currency';
import { ItineraryDayView } from '@/features/itineraries/components/itinerary-day-view';
import { formatCalendarDate } from '@/features/itineraries/dates';
import { loadPageReferences } from '@/features/itineraries/server-data';
import type { Itinerary } from '@/features/itineraries/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reported itinerary',
};

/**
 * GEN-10 with ACC-11: the read-only view an admin uses to judge a reported or
 * hidden itinerary. The backend answers 403 for any other private itinerary and
 * never includes the owner's linked bookings, so this page has nothing to edit.
 */
export default async function AdminItineraryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!(await requireAdmin(`/admin/reports/itinerary/${id}`))) return null;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();

  const [detail, references] = await Promise.all([
    serverApiFetch<Itinerary>(`/api/itineraries/${encodeURIComponent(id)}`),
    loadPageReferences(),
  ]);
  if (detail.status === 404) notFound();

  if (!detail.ok || !detail.data) {
    const forbidden = detail.status === 403;
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <Alert variant="destructive">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>{forbidden ? 'This itinerary is private' : 'Itinerary could not load'}</AlertTitle>
          <AlertDescription>
            {forbidden
              ? 'Admins can open a private itinerary only after it has been reported or hidden.'
              : (detail.error?.message ?? 'The backend did not answer. Try again in a moment.')}
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href="/admin/reports?targetType=itinerary">Back to reports</Link>
        </Button>
      </div>
    );
  }

  const itinerary = detail.data;

  return (
    <DisplayCurrencyProvider initialCurrency={itinerary.totals.displayCurrency}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Button asChild variant="ghost" size="sm" className="self-start">
            <Link href="/admin/reports?targetType=itinerary">
              <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
              Back to reports
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-2xl font-semibold text-foreground">{itinerary.title}</h2>
            <Badge variant="outline" className="capitalize">
              {itinerary.visibility}
            </Badge>
            {itinerary.isHidden ? <Badge variant="destructive">Hidden by a moderator</Badge> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Starts {formatCalendarDate(itinerary.startDate, { day: '2-digit', month: 'long', year: 'numeric' })}. Read-only moderation
            view: the owner&apos;s bookings are not shown.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Timetable</h2>
            <ItineraryDayView
              days={itinerary.days}
              groups={itinerary.cityGroups}
              transports={itinerary.transportCosts}
              cities={references.cities}
            />
          </div>
          <aside className="flex min-w-0 flex-col gap-4">
            <CityGroupTimeline groups={itinerary.cityGroups} cities={references.cities} />
          </aside>
        </div>
      </div>
    </DisplayCurrencyProvider>
  );
}

import Link from 'next/link';
import type { Metadata } from 'next';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/ssr';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { serverApiFetch } from '@/lib/api/server';
import { AirlineProfileWorkspace } from '@/features/airline-moderator/airline-profile';
import { requireAirlineModerator } from '@/features/airline-moderator/server-auth';
import type { AirlineProfile } from '@/features/airline-moderator/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Airline profile & policies',
};

export default async function AirlineProfilePage() {
  const moderator = await requireAirlineModerator();
  if (!moderator) return null;

  const result = await serverApiFetch<AirlineProfile>(
    `/api/airlines/${encodeURIComponent(moderator.providerId)}`,
  );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Airline profile &amp; policies</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold text-foreground">
          Profile &amp; policies
        </h2>
        <p className="text-sm text-muted-foreground">
          Your airline identity, baggage allowance and cancellation terms. Only the fields you
          change are saved.
        </p>
      </div>

      {!result.ok || !result.data ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" weight="duotone" />
          <AlertTitle>Your airline profile could not be loaded</AlertTitle>
          <AlertDescription>
            {result.error?.message ??
              'Something went wrong while reading your airline. Refresh the page to try again.'}
          </AlertDescription>
        </Alert>
      ) : (
        <AirlineProfileWorkspace airline={result.data} />
      )}
    </div>
  );
}

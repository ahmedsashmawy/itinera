import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LockIcon, WarningIcon } from '@phosphor-icons/react/dist/ssr';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { serverApiFetch } from '@/lib/api/server';
import type { UserProfile } from '@/lib/api/types';
import { roleHomePath } from '@/lib/auth/safe-next';
import { FavouritesList } from '@/features/favourites/favourites-list';
import {
  favouritesHref,
  favouritesListPath,
  parseFavouritesQuery,
} from '@/features/favourites/query';
import type { FavouriteListResponse } from '@/features/favourites/types';

/** BON-02 `/favourites`: per-request SSR with the caller's cookies (routes.csv `SSR+Client`). */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Favourites',
};

function loginRedirect(nextPath: string): never {
  redirect(`/login?next=${encodeURIComponent(nextPath)}`);
}

function PageHeader() {
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="font-display text-3xl font-semibold text-foreground">Favourites</h1>
      <p className="text-sm text-muted-foreground">
        Hotels and public itineraries you saved, newest first.
      </p>
    </header>
  );
}

export default async function FavouritesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseFavouritesQuery(await searchParams);
  const nextPath = favouritesHref(query);

  const session = await serverApiFetch<UserProfile>('/api/auth/me');
  if (!session.ok || !session.data) {
    // A backend outage is not a sign-out: let the route error boundary offer a retry.
    if (session.status >= 500) {
      throw new Error(session.error?.message ?? 'The account service is temporarily unavailable.');
    }
    loginRedirect(nextPath);
  }

  const user = session.data;
  if (user.mustChangePassword) {
    redirect('/change-password');
  }

  if (user.role !== 'user') {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader />
        <Alert>
          <LockIcon aria-hidden="true" />
          <AlertTitle>Favourites are for traveller accounts</AlertTitle>
          <AlertDescription>
            Your account is signed in as {user.role === 'admin' ? 'an admin' : 'a moderator'}.
            Saving hotels and itineraries is available to traveller accounts only.
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm" className="self-start">
          <Link href={roleHomePath(user.role, user.providerType)}>Go to your workspace</Link>
        </Button>
      </div>
    );
  }

  const result = await serverApiFetch<FavouriteListResponse>(
    favouritesListPath(query.page, query.type),
  );
  if (result.status === 401) {
    loginRedirect(nextPath);
  }

  // A page past the end (e.g. after removals elsewhere) moves to the last real page.
  if (
    result.ok &&
    result.data &&
    result.data.meta.totalPages > 0 &&
    query.page > result.data.meta.totalPages
  ) {
    redirect(favouritesHref({ page: result.data.meta.totalPages, type: query.type }));
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader />
      {!result.ok || !result.data ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <WarningIcon aria-hidden="true" />
            <AlertTitle>Could not load your favourites</AlertTitle>
            <AlertDescription>
              {result.error?.message ?? 'The favourites service is unavailable. Try again shortly.'}
            </AlertDescription>
          </Alert>
          <Button asChild variant="outline" size="sm" className="self-start">
            <Link href={nextPath}>Try again</Link>
          </Button>
        </div>
      ) : (
        <FavouritesList initialData={result.data} type={query.type} />
      )}
    </div>
  );
}

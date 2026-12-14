'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart as HeartIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { AnimatedList, AnimatedListItem } from '@/components/shared/motion-primitives';
import { EmptyState } from '@/components/shared/empty-state';
import { PaginationBar } from '@/components/shared/pagination-bar';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { deleteFavourite } from './api';
import { FavouriteCard, favouriteLabel } from './favourite-card';
import { favouritesHref } from './query';
import type { FavouriteListResponse, FavouriteTargetType, FavouriteView } from './types';

export interface FavouritesListProps {
  initialData: FavouriteListResponse;
  type?: FavouriteTargetType;
}

const FILTERS: { label: string; type?: FavouriteTargetType }[] = [
  { label: 'All' },
  { label: 'Hotels', type: 'hotel' },
  { label: 'Itineraries', type: 'itinerary' },
];

const EMPTY_COPY: Record<
  'all' | FavouriteTargetType,
  { title: string; description: string; actionLabel: string; actionHref: string }
> = {
  all: {
    title: 'No favourites yet',
    description: 'Save hotels and public itineraries to find them here later.',
    actionLabel: 'Find a hotel',
    actionHref: '/hotels',
  },
  hotel: {
    title: 'No saved hotels',
    description: 'Open a hotel and press Save to keep it on this list.',
    actionLabel: 'Find a hotel',
    actionHref: '/hotels',
  },
  itinerary: {
    title: 'No saved itineraries',
    description: 'Open a public itinerary and press Save to keep it on this list.',
    actionLabel: 'Explore itineraries',
    actionHref: '/itineraries/explore',
  },
};

/**
 * BON-02 `/favourites` list. Data comes from the server render; removing a
 * favourite confirms first (GEN-03), deletes by the favourite record `id`, then
 * refreshes the server data so totals and pages stay correct.
 */
export function FavouritesList({ initialData, type }: FavouritesListProps) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [removedIds, setRemovedIds] = React.useState<ReadonlySet<string>>(() => new Set());
  const [confirming, setConfirming] = React.useState<FavouriteView | null>(null);
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  const { meta } = initialData;
  const visible = initialData.data.filter((favourite) => !removedIds.has(favourite.id));

  const goTo = (page: number) => router.push(favouritesHref({ page, type }));

  const remove = async (favourite: FavouriteView) => {
    setRemovingId(favourite.id);
    try {
      await deleteFavourite(favourite.id);
      toast.success('Removed from your favourites.');
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      // 404: it was already removed elsewhere, which is the state the user asked for.
      if (!(error instanceof ApiRequestError && error.status === 404)) {
        toast.error(
          error instanceof ApiRequestError ? error.message : 'Could not remove this favourite.',
        );
        return;
      }
    } finally {
      setRemovingId(null);
    }

    setConfirming(null);
    setRemovedIds((current) => new Set(current).add(favourite.id));
    const remainingOnPage = visible.filter((row) => row.id !== favourite.id).length;
    if (remainingOnPage === 0 && meta.page > 1) {
      goTo(meta.page - 1);
    } else {
      router.refresh();
    }
  };

  const empty = EMPTY_COPY[type ?? 'all'];

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Filter favourites" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => {
          const active = filter.type === type;
          return (
            <Button
              key={filter.label}
              asChild
              size="sm"
              variant={active ? 'default' : 'outline'}
            >
              <Link
                href={favouritesHref({ page: 1, type: filter.type })}
                aria-current={active ? 'page' : undefined}
              >
                {filter.label}
              </Link>
            </Button>
          );
        })}
      </nav>

      {visible.length === 0 ? (
        <EmptyState
          headingAs="h2"
          icon={<HeartIcon aria-hidden="true" className="size-5" />}
          title={meta.page > 1 && meta.total > 0 ? 'Nothing on this page' : empty.title}
          description={
            meta.page > 1 && meta.total > 0
              ? 'This page is past the end of your list.'
              : empty.description
          }
          actionLabel={meta.page > 1 && meta.total > 0 ? 'Go to the first page' : empty.actionLabel}
          actionHref={
            meta.page > 1 && meta.total > 0 ? favouritesHref({ page: 1, type }) : empty.actionHref
          }
        />
      ) : (
        <AnimatedList className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((favourite) => (
            <AnimatedListItem key={favourite.id}>
              <FavouriteCard
                favourite={favourite}
                removing={removingId === favourite.id}
                onRemove={setConfirming}
              />
            </AnimatedListItem>
          ))}
        </AnimatedList>
      )}

      <PaginationBar meta={meta} onPageChange={goTo} />

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !removingId) setConfirming(null);
        }}
        title="Remove from favourites?"
        description={
          <span>
            <strong className="font-semibold text-foreground">
              {confirming ? favouriteLabel(confirming) : ''}
            </strong>{' '}
            will be taken off your favourites list. You can save it again at any time.
          </span>
        }
        confirmLabel="Remove"
        cancelLabel="Keep it"
        variant="destructive"
        isPending={removingId !== null}
        onConfirm={() => (confirming ? remove(confirming) : undefined)}
      />
    </div>
  );
}

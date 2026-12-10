'use client';

import * as React from 'react';
import { HeartIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { createFavourite, deleteFavourite, findFavouriteId } from './api';
import type { FavouriteTargetType } from './types';

export interface FavouriteToggleProps {
  targetType: FavouriteTargetType;
  targetId: string;
  /**
   * The favourite record id when the host already knows it, `null` when it knows
   * the target is not saved. Leave it out and the toggle looks it up itself.
   */
  initialFavouriteId?: string | null;
}

const NOUN: Record<FavouriteTargetType, string> = {
  hotel: 'hotel',
  itinerary: 'itinerary',
};

/**
 * BON-02 save/unsave control for a hotel or public itinerary.
 *
 * - Guests are sent to sign in and back here (ACC-10).
 * - Only `user` accounts can save; moderators and admins see a disabled control.
 * - Saving posts `{ targetType, targetId }`; a `409 DUPLICATE` means it is already
 *   saved, so the toggle looks up the favourite record and stays on.
 * - Removing deletes by the favourite record `id`, never by `targetId`.
 */
export function FavouriteToggle({ targetType, targetId, initialFavouriteId }: FavouriteToggleProps) {
  const { user, isLoading, redirectToLogin } = useAuth();
  const canSave = user?.role === 'user';
  const noun = NOUN[targetType];
  const descriptionId = React.useId();

  // `undefined` = not looked up yet, `null` = not saved, string = favourite record id.
  const [favouriteId, setFavouriteId] = React.useState<string | null | undefined>(
    initialFavouriteId,
  );
  const [saved, setSaved] = React.useState(Boolean(initialFavouriteId));
  const [pending, setPending] = React.useState(false);

  const lookupNeeded = canSave && favouriteId === undefined;

  React.useEffect(() => {
    if (!lookupNeeded) return;
    let active = true;
    findFavouriteId(targetType, targetId)
      .then((id) => {
        if (!active) return;
        setFavouriteId(id);
        setSaved(Boolean(id));
      })
      .catch(() => {
        // Show the control as unsaved; a later save answers 409 if it was saved.
        if (active) setFavouriteId(null);
      });
    return () => {
      active = false;
    };
  }, [lookupNeeded, targetType, targetId]);

  const save = async () => {
    setPending(true);
    setSaved(true);
    try {
      const created = await createFavourite(targetType, targetId);
      setFavouriteId(created.id);
      toast.success('Saved to your favourites.');
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === 'DUPLICATE') {
        const existingId = await findFavouriteId(targetType, targetId).catch(() => null);
        setFavouriteId(existingId);
        setSaved(true);
        toast.info(`This ${noun} is already in your favourites.`);
        return;
      }
      setSaved(false);
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      if (error instanceof ApiRequestError && error.status === 404) {
        toast.error(`This ${noun} can no longer be saved.`);
        return;
      }
      toast.error(
        error instanceof ApiRequestError ? error.message : 'Could not save to favourites.',
      );
    } finally {
      setPending(false);
    }
  };

  const remove = async () => {
    setPending(true);
    setSaved(false);
    try {
      const id = favouriteId ?? (await findFavouriteId(targetType, targetId));
      if (id) {
        await deleteFavourite(id);
      }
      setFavouriteId(null);
      toast.success('Removed from your favourites.');
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) {
        // Already gone (removed in another tab): the end state is what was asked for.
        setFavouriteId(null);
        return;
      }
      setSaved(true);
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        error instanceof ApiRequestError ? error.message : 'Could not remove from favourites.',
      );
    } finally {
      setPending(false);
    }
  };

  const onClick = () => {
    if (!user) {
      redirectToLogin();
      return;
    }
    if (!canSave || pending) return;
    void (saved ? remove() : save());
  };

  const roleBlocked = Boolean(user) && !canSave;
  const busy = pending || lookupNeeded;

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={saved ? 'secondary' : 'outline'}
        size="sm"
        aria-pressed={saved}
        aria-busy={busy || undefined}
        aria-describedby={roleBlocked ? descriptionId : undefined}
        disabled={isLoading || busy || roleBlocked}
        onClick={onClick}
      >
        <HeartIcon
          data-icon="inline-start"
          aria-hidden="true"
          weight={saved ? 'fill' : 'regular'}
          className={saved ? 'text-accent' : undefined}
        />
        {saved ? 'Saved' : 'Save'}
        <span className="sr-only"> {noun} to favourites</span>
      </Button>
      {roleBlocked ? (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          Favourites are for traveller accounts.
        </p>
      ) : null}
    </div>
  );
}

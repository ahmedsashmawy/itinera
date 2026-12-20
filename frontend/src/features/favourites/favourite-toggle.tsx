'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { HeartIcon } from '@/components/icons/heart-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { cn } from '@/lib/utils';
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
  const userId = user?.id;
  const noun = NOUN[targetType];
  const descriptionId = React.useId();

  // `undefined` = not looked up yet, `null` = not saved, string = favourite record id.
  const [favouriteId, setFavouriteId] = React.useState<string | null | undefined>(
    initialFavouriteId,
  );
  const [saved, setSaved] = React.useState(Boolean(initialFavouriteId));
  const [pending, setPending] = React.useState(false);

  // A reused instance (new target) or a different signed-in user must not keep the
  // previous saved state. Reset during render so the stale state is never painted.
  const resetKey = `${targetType}:${targetId}`;
  const [seen, setSeen] = React.useState({ resetKey, userId });
  if (seen.resetKey !== resetKey || seen.userId !== userId) {
    // The host's `initialFavouriteId` describes its current target for its current
    // user; after a user change, look the state up again instead.
    const nextId = seen.userId !== userId ? undefined : initialFavouriteId;
    setSeen({ resetKey, userId });
    setFavouriteId(nextId);
    setSaved(Boolean(nextId));
    setPending(false);
  }

  // Requests started for an earlier target or user must not write into the new state.
  const scopeRef = React.useRef(`${resetKey}:${userId ?? ''}`);
  React.useLayoutEffect(() => {
    scopeRef.current = `${resetKey}:${userId ?? ''}`;
  }, [resetKey, userId]);

  const lookupNeeded = canSave && favouriteId === undefined;
  // Only a traveller session can have a saved state; guests and staff always see "Save".
  const isSaved = canSave && saved;

  const { ref, start, triggerProps } = useIconTrigger();
  const wasSaved = React.useRef(isSaved);
  React.useEffect(() => {
    if (!wasSaved.current && isSaved) {
      start();
    }
    wasSaved.current = isSaved;
  }, [isSaved, start]);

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
  }, [lookupNeeded, targetType, targetId, userId]);

  const save = async () => {
    const scope = scopeRef.current;
    const current = () => scopeRef.current === scope;
    setPending(true);
    setSaved(true);
    try {
      const created = await createFavourite(targetType, targetId);
      if (!current()) return;
      setFavouriteId(created.id);
      toast.success('Saved to your favourites.');
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === 'DUPLICATE') {
        const existingId = await findFavouriteId(targetType, targetId).catch(() => null);
        if (!current()) return;
        setFavouriteId(existingId);
        setSaved(true);
        toast.info(`This ${noun} is already in your favourites.`);
        return;
      }
      if (!current()) return;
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
      if (current()) setPending(false);
    }
  };

  const remove = async () => {
    const scope = scopeRef.current;
    const current = () => scopeRef.current === scope;
    setPending(true);
    setSaved(false);
    try {
      const id = favouriteId ?? (await findFavouriteId(targetType, targetId));
      if (id) {
        await deleteFavourite(id);
      }
      if (!current()) return;
      setFavouriteId(null);
      toast.success('Removed from your favourites.', {
        action: { label: 'Undo', onClick: () => void save() },
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) {
        // Already gone (removed in another tab): the end state is what was asked for.
        if (current()) setFavouriteId(null);
        return;
      }
      if (!current()) return;
      setSaved(true);
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        error instanceof ApiRequestError ? error.message : 'Could not remove from favourites.',
      );
    } finally {
      if (current()) setPending(false);
    }
  };

  const onClick = () => {
    if (!user) {
      redirectToLogin();
      return;
    }
    if (!canSave || pending) return;
    void (isSaved ? remove() : save());
  };

  const roleBlocked = Boolean(user) && !canSave;
  const busy = pending || lookupNeeded;

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={isSaved ? 'secondary' : 'outline'}
        size="sm"
        // A toggle keeps one name; `aria-pressed` carries the saved state, so it is
        // announced as "Save hotel to favourites, toggle button, pressed". The visible
        // label stays "Save" too (WCAG 2.5.3): the filled heart and the secondary
        // style show the saved state.
        aria-label={`Save ${noun} to favourites`}
        aria-pressed={isSaved}
        aria-busy={busy || undefined}
        aria-describedby={roleBlocked ? descriptionId : undefined}
        disabled={isLoading || busy || roleBlocked}
        onClick={onClick}
        {...triggerProps}
      >
        <HeartIcon
          ref={ref}
          duration={0.75}
          size={16}
          aria-hidden="true"
          data-icon="inline-start"
          className={cn(isSaved && 'text-accent [&_svg]:fill-current')}
        />
        Save
      </Button>
      {roleBlocked ? (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          Favourites are for traveler accounts.
        </p>
      ) : null}
    </div>
  );
}

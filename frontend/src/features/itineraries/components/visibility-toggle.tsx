'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { GlobeIcon } from '@/components/icons/globe-icon';
import { LockIcon } from '@/components/icons/lock-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { updateItinerary } from '../api';
import { revalidatePublicItinerary } from '../public-revalidation';
import type { ItineraryVisibility } from '../types';

/**
 * ITN-20: switch an itinerary between private and public. Going public is
 * confirmed because it lists the plan in shared search and allows clones.
 */
export function VisibilityToggle({
  itineraryId,
  visibility,
}: {
  itineraryId: string;
  visibility: ItineraryVisibility;
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const { ref: iconRef, triggerProps } = useIconTrigger();
  const isPublic = visibility === 'public';

  const setVisibility = async (next: ItineraryVisibility) => {
    setPending(true);
    try {
      await updateItinerary(itineraryId, { visibility: next });
      if (next === 'private') await revalidatePublicItinerary(itineraryId).catch(() => false);
      toast.success(
        next === 'public'
          ? 'Now public. Listed in shared search and open to clones.'
          : 'Now private. Only you can open it.',
      );
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        error instanceof ApiRequestError ? error.message : 'Could not change visibility.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={isPublic ? 'outline' : 'default'}
        size="sm"
        disabled={pending}
        onClick={() => (isPublic ? void setVisibility('private') : setOpen(true))}
        {...triggerProps}
      >
        {isPublic ? (
          <LockIcon ref={iconRef} size={16} aria-hidden="true" data-icon="inline-start" />
        ) : (
          <GlobeIcon ref={iconRef} size={16} aria-hidden="true" data-icon="inline-start" />
        )}
        {pending ? 'Saving…' : isPublic ? 'Make private' : 'Make public'}
      </Button>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Make this itinerary public?"
        description={
          <span>
            Anyone with the link can read it, and it appears in shared search where other
            travelers can clone their own copy. You can make it private again at any time.
          </span>
        }
        confirmLabel="Make public"
        cancelLabel="Keep private"
        variant="accent"
        isPending={pending}
        onConfirm={() => setVisibility('public')}
      />
    </>
  );
}

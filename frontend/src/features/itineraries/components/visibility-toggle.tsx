'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { GlobeHemisphereWestIcon, LockIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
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
  const isPublic = visibility === 'public';

  const setVisibility = async (next: ItineraryVisibility) => {
    setPending(true);
    try {
      await updateItinerary(itineraryId, { visibility: next });
      if (next === 'private') await revalidatePublicItinerary(itineraryId).catch(() => false);
      toast.success(
        next === 'public'
          ? 'Now public — listed in shared search and open to clones'
          : 'Now private — only you can open it',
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
      >
        {isPublic ? (
          <LockIcon data-icon="inline-start" aria-hidden="true" />
        ) : (
          <GlobeHemisphereWestIcon data-icon="inline-start" aria-hidden="true" />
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
            travellers can clone their own copy. You can make it private again at any time.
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

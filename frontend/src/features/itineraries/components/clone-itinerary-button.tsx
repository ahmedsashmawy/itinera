'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CopyIcon } from '@/components/icons/copy-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { clonePublicItinerary } from '../api';

/**
 * ITN-21: clones a public plan into the signed-in traveller's own private
 * itinerary, attributed to the source author by the backend. Guests are sent
 * through the ACC-10 login redirect and come back to this page.
 */
export function CloneItineraryButton({ itineraryId }: { itineraryId: string }) {
  const router = useRouter();
  const { user, isLoading, redirectToLogin } = useAuth();
  const [cloning, setCloning] = React.useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const clone = async () => {
    if (isLoading) return;
    if (!user) {
      redirectToLogin(`/itineraries/public/${itineraryId}`);
      return;
    }

    setCloning(true);
    try {
      const copy = await clonePublicItinerary(itineraryId);
      toast.success('Plan copied to your itineraries. It is private until you publish it.');
      router.push(`/itineraries/${copy._id}/edit`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin(`/itineraries/public/${itineraryId}`);
        return;
      }
      toast.error(
        error instanceof Error ? error.message : 'Could not clone this itinerary.',
      );
    } finally {
      setCloning(false);
    }
  };

  return (
    <Button type="button" onClick={clone} disabled={cloning || isLoading} {...triggerProps}>
      <CopyIcon ref={ref} size={16} aria-hidden="true" data-icon="inline-start" />
      {cloning ? 'Cloning…' : 'Clone this plan'}
    </Button>
  );
}

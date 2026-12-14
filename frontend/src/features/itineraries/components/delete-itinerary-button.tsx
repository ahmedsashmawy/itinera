'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { TrashIcon } from '@/components/icons/trash-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { deleteItinerary } from '../api';
import { revalidatePublicItinerary } from '../public-revalidation';

/**
 * ITN-01 / GEN-03: delete always passes through `<ConfirmDialog />`.
 */
export function DeleteItineraryButton({
  itineraryId,
  title,
  redirectTo,
  label = 'Delete itinerary',
  variant = 'destructive',
  size = 'default',
}: {
  itineraryId: string;
  title: string;
  redirectTo?: string;
  label?: string;
  variant?: 'destructive' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'icon';
}) {
  const router = useRouter();
  const { redirectToLogin } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const confirm = async () => {
    setIsPending(true);
    try {
      await deleteItinerary(itineraryId);
      await revalidatePublicItinerary(itineraryId).catch(() => false);
      toast.success(`"${title}" deleted`);
      setOpen(false);
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        error instanceof ApiRequestError ? error.message : 'Could not delete the itinerary.',
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={() => setOpen(true)}
        aria-label={size === 'icon' ? `Delete ${title}` : label}
        {...triggerProps}
      >
        <TrashIcon
          ref={ref}
          duration={0.8}
          size={16}
          aria-hidden="true"
          data-icon="inline-start"
        />
        {size !== 'icon' && label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this itinerary?"
        description={
          <span>
            <strong className="font-semibold text-foreground">{title}</strong> and every day,
            activity and budget in it will be removed. Clones other travelers already made keep
            their own copy.
          </span>
        }
        confirmLabel="Delete itinerary"
        isPending={isPending}
        onConfirm={confirm}
      />
    </>
  );
}

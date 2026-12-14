'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { DownloadIcon } from '@/components/icons/download-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';

function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const quoted = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  return quoted?.[1] ? decodeURIComponent(quoted[1]) : fallback;
}

/**
 * FLT-23: the e-ticket endpoint returns PDF bytes, not JSON, so this is the one
 * booking call that bypasses `apiFetch` and streams a blob into a download.
 */
export function ETicketButton({
  bookingId,
  reference,
}: {
  bookingId: string;
  reference?: string;
}) {
  const { redirectToLogin } = useAuth();
  const [isPending, setIsPending] = useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const download = async () => {
    if (isPending) return;
    setIsPending(true);
    try {
      const ticketUrl = `/api/flight-bookings/${encodeURIComponent(bookingId)}/e-ticket`;
      const requestTicket = () => fetch(ticketUrl, { credentials: 'include' });
      let response = await requestTicket();
      if (response.status === 401) {
        // Match `apiFetch`: one silent access-cookie refresh before sign-in.
        const refreshed = await fetch('/api/auth/refresh', {
          method: 'POST',
          credentials: 'include',
        });
        if (refreshed.ok) response = await requestTicket();
      }
      if (response.status === 401) {
        redirectToLogin();
        return;
      }
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message || 'That booking has no active e-ticket.');
      }
      const blob = await response.blob();
      const fallback = `e-ticket-${reference ?? bookingId}.pdf`;
      const filename = filenameFromDisposition(response.headers.get('content-disposition'), fallback);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      toast.success('E-ticket download started.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not download the e-ticket.');
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={download} {...triggerProps}>
      <DownloadIcon ref={ref} duration={0.8} size={16} aria-hidden="true" data-icon="inline-start" />
      {isPending ? 'Preparing…' : 'Download e-ticket'}
    </Button>
  );
}

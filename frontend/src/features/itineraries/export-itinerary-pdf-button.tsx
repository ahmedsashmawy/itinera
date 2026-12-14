'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { DownloadIcon } from '@/components/icons/download-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';

export interface ExportItineraryPdfButtonProps {
  itineraryId: string;
  displayCurrency?: string;
}

/** `GET /api/itineraries/:id/pdf`, with `?display=` only when a currency is chosen. */
export function itineraryPdfPath(itineraryId: string, displayCurrency?: string): string {
  const path = `/api/itineraries/${encodeURIComponent(itineraryId)}/pdf`;
  const currency = displayCurrency?.trim().toUpperCase();
  return currency && /^[A-Z]{3}$/.test(currency)
    ? `${path}?display=${encodeURIComponent(currency)}`
    : path;
}

/** Keeps a server-supplied name to a safe basename that ends in `.pdf`. */
function safePdfName(raw: string): string | null {
  const base = raw.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f"]/g, '').trim();
  if (!base) return null;
  return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
}

/**
 * Reads the download name from `Content-Disposition`, preferring the RFC 5987
 * `filename*=UTF-8''...` form over `filename="..."`, and falling back to
 * `itinerary-<id>.pdf` when the header is missing or unusable.
 */
export function pdfFilenameFromDisposition(header: string | null, itineraryId: string): string {
  const fallback = `itinerary-${itineraryId}.pdf`;
  if (!header) return fallback;

  const extended = /filename\*\s*=\s*(?:[\w-]+)?'[^']*'([^;]+)/i.exec(header);
  if (extended?.[1]) {
    try {
      const name = safePdfName(decodeURIComponent(extended[1].trim().replace(/^"|"$/g, '')));
      if (name) return name;
    } catch {
      // Malformed percent-encoding: fall through to the plain filename.
    }
  }

  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(header);
  const value = plain?.[1] ?? plain?.[2];
  return (value && safePdfName(value)) || fallback;
}

async function refreshSession(): Promise<boolean> {
  try {
    const response = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
    return response.ok;
  } catch {
    return false;
  }
}

async function errorMessage(response: Response): Promise<string> {
  const fallback =
    response.status === 404
      ? 'This itinerary is not available to export.'
      : response.status === 403
        ? 'You do not have access to export this itinerary.'
        : 'The PDF could not be created. Try again in a moment.';
  if (!(response.headers.get('content-type') ?? '').includes('application/json')) return fallback;
  const payload = (await response.json().catch(() => null)) as { message?: unknown } | null;
  return typeof payload?.message === 'string' && payload.message ? payload.message : fallback;
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser a tick to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * ITN-28: downloads the itinerary as a PDF. A binary response cannot go through
 * `apiFetch` (it parses JSON), so this sends its own credentialed request and
 * retries once after `POST /api/auth/refresh` on `401`, like `apiFetch` does.
 */
export function ExportItineraryPdfButton({
  itineraryId,
  displayCurrency,
}: ExportItineraryPdfButtonProps) {
  const { redirectToLogin } = useAuth();
  const [pending, setPending] = React.useState(false);
  const { ref, triggerProps } = useIconTrigger();

  const exportPdf = async () => {
    if (pending) return;
    setPending(true);
    try {
      const path = itineraryPdfPath(itineraryId, displayCurrency);
      const send = () =>
        fetch(path, { credentials: 'include', headers: { accept: 'application/pdf' } });

      let response = await send();
      if (response.status === 401 && (await refreshSession())) {
        response = await send();
      }
      if (response.status === 401) {
        redirectToLogin();
        return;
      }
      if (!response.ok) {
        toast.error(await errorMessage(response));
        return;
      }

      const blob = await response.blob();
      const pdf = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      const filename = pdfFilenameFromDisposition(
        response.headers.get('content-disposition'),
        itineraryId,
      );
      saveBlob(pdf, filename);
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error('The PDF could not be downloaded. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => void exportPdf()}
      {...triggerProps}
    >
      <DownloadIcon
        ref={ref}
        duration={0.8}
        size={16}
        aria-hidden="true"
        data-icon="inline-start"
      />
      {pending ? 'Preparing PDF…' : 'Export PDF'}
    </Button>
  );
}

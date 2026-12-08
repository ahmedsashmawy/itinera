'use client';

import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/**
 * ITN-28 slot. P5 owns `frontend/src/features/itineraries/export-itinerary-pdf-button.tsx`;
 * once that file lands this slot is swapped for `<ExportItineraryPdfButton />`
 * with the same `itineraryId`, `displayCurrency` and `title` props. Until then
 * the control stays honest about the pending export instead of faking a PDF.
 */
export function ExportPdfSlot() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() =>
        toast.info('PDF export arrives with the itinerary export feature.')
      }
    >
      <DownloadSimpleIcon data-icon="inline-start" aria-hidden="true" />
      Export PDF
    </Button>
  );
}

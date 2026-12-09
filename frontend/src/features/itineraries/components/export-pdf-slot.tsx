'use client';

import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

/**
 * P5 export slot. P5 owns `frontend/src/features/itineraries/export-itinerary-pdf-button.tsx`;
 * once that file lands this slot is swapped for `<ExportItineraryPdfButton />`
 * with the same `itineraryId` and `displayCurrency` props. Until then the
 * control stays honest about the pending export instead of faking a PDF.
 */
export function ExportPdfSlot({
  itineraryId,
  displayCurrency,
}: {
  itineraryId: string;
  displayCurrency?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={`Export itinerary ${itineraryId} as PDF`}
      onClick={() =>
        toast.info(
          displayCurrency
            ? `PDF export arrives with the itinerary export feature (${displayCurrency}).`
            : 'PDF export arrives with the itinerary export feature.',
        )
      }
    >
      <DownloadSimpleIcon data-icon="inline-start" aria-hidden="true" />
      Export PDF
    </Button>
  );
}

'use client';

import { ExportPdfSlot } from './export-pdf-slot';
import { DeleteItineraryButton } from './delete-itinerary-button';
import { VisibilityToggle } from './visibility-toggle';
import type { ItineraryVisibility } from '../types';

/** ITN-20 / ITN-28: the detail header's client islands, kept off the SSR shell. */
export function ItineraryActions({
  itineraryId,
  title,
  visibility,
}: {
  itineraryId: string;
  title: string;
  visibility: ItineraryVisibility;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
      <VisibilityToggle itineraryId={itineraryId} visibility={visibility} />
      <ExportPdfSlot />
      <span className="sm:ml-auto">
        <DeleteItineraryButton
          itineraryId={itineraryId}
          title={title}
          redirectTo="/itineraries"
          variant="ghost"
          size="sm"
        />
      </span>
    </div>
  );
}

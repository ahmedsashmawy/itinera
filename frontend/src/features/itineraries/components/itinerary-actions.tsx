'use client';

import { ExportItineraryPdfButton } from '../export-itinerary-pdf-button';
import { DeleteItineraryButton } from './delete-itinerary-button';
import { useDisplayCurrency } from './display-currency';
import { VisibilityToggle } from './visibility-toggle';
import type { ItineraryVisibility } from '../types';

/** ITN-20: the detail header's client islands, kept off the SSR shell. */
export function ItineraryActions({
  itineraryId,
  title,
  visibility,
}: {
  itineraryId: string;
  title: string;
  visibility: ItineraryVisibility;
}) {
  const { displayCurrency } = useDisplayCurrency();

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
      <VisibilityToggle itineraryId={itineraryId} visibility={visibility} />
      <ExportItineraryPdfButton itineraryId={itineraryId} displayCurrency={displayCurrency} />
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

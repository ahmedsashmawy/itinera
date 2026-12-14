'use client';

import * as React from 'react';
import { CopyButton } from '@/components/shared/copy-button';
import { PrintButton } from '@/components/shared/print-button';
import { FavouriteToggle } from '@/features/favourites/favourite-toggle';
import { ReportContentButton } from '@/features/reports/report-content-button';

/**
 * ITN-21 / GEN-09 / BON-02: share, save and report controls on the public read-only page. The
 * page is ISR, so the absolute URL comes from the browser rather than headers.
 * `useSyncExternalStore` keeps the first client render equal to the server
 * snapshot, avoiding a hydration mismatch on the copy button.
 */
export function PublicShareActions({ itineraryId }: { itineraryId: string }) {
  const shareUrl = React.useSyncExternalStore(
    React.useCallback(() => () => {}, []),
    () => window.location.href,
    () => '',
  );
  // The public itinerary page is an ISR server component that owns the
  // printable markup. Target its shared `main` landmark so this island can
  // print the whole plan without threading a ref through the page.
  const printContentRef = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    printContentRef.current = document.getElementById('main-content') ?? document.body;
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton
        value={shareUrl}
        label="Copy link"
        copiedLabel="Link copied"
        successMessage="Itinerary link copied."
        size="sm"
        ariaLabel="Copy link to this public itinerary"
      />
      <PrintButton
        contentRef={printContentRef}
        documentTitle={`Itinera itinerary ${itineraryId}`}
        label="Print itinerary"
        size="sm"
      />
      <FavouriteToggle targetType="itinerary" targetId={itineraryId} />
      <ReportContentButton targetType="itinerary" targetId={itineraryId} size="sm" />
    </div>
  );
}

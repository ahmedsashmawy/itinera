import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PublicShareActions } from '../components/public-share-actions';

vi.mock('@/features/favourites/favourite-toggle', () => ({
  FavouriteToggle: ({ targetType, targetId }: { targetType: string; targetId: string }) => (
    <button type="button">{`Favourite ${targetType} ${targetId}`}</button>
  ),
}));
vi.mock('@/features/reports/report-content-button', () => ({
  ReportContentButton: ({ targetType, targetId }: { targetType: string; targetId: string }) => (
    <button type="button">{`Report ${targetType} ${targetId}`}</button>
  ),
}));

const itineraryId = '674a1f0e8b3c2a0012ab3400';

describe('PublicShareActions', () => {
  afterEach(cleanup);

  it('offers copy, save (BON-02) and report controls for the public itinerary', () => {
    render(<PublicShareActions itineraryId={itineraryId} />);

    expect(
      screen.getByRole('button', { name: 'Copy link to this public itinerary' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Favourite itinerary ${itineraryId}` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Report itinerary ${itineraryId}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print itinerary' })).toBeInTheDocument();
  });
});

'use client';

import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { KiboCombobox, type ComboboxOption } from '@/components/kibo/combobox';
import { fetchAllPages } from '@/components/shared/reference-selects';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/auth/auth-context';

interface ItineraryOption {
  _id: string;
  title: string;
  visibility: 'private' | 'public';
}

interface ItineraryPickerProps {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}

export function ItineraryPicker({ value, onChange, disabled }: ItineraryPickerProps) {
  const id = useId();
  const { user } = useAuth();
  const trips = useQuery({
    queryKey: ['blog-itinerary-options', user?.id],
    queryFn: () => fetchAllPages<ItineraryOption>('/api/itineraries', Number.MAX_SAFE_INTEGER),
    enabled: Boolean(user),
    staleTime: 60_000,
    retry: false,
  });

  const options: ComboboxOption[] = (trips.data ?? []).map((trip) => ({
    value: trip._id,
    label: trip.title,
    meta: trip.visibility === 'public' ? 'Public' : 'Private',
  }));
  // Older posts may link a public trip outside this author's own list.
  if (value && !options.some((option) => option.value === value)) {
    options.unshift({ value, label: 'Currently attached itinerary' });
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Attached itinerary (optional)</Label>
      <KiboCombobox
        id={id}
        value={value ?? undefined}
        onChange={(next) => onChange(next || null)}
        options={options}
        ariaLabel="Attached itinerary"
        placeholder={trips.isPending ? 'Loading itineraries…' : 'Choose an itinerary'}
        searchPlaceholder="Search your itineraries"
        emptyLabel="No matching itineraries."
        allowClear
        disabled={disabled || (!value && (!trips.data?.length || trips.isPending))}
      />
      {trips.isError ? (
        <div className="flex flex-wrap items-center gap-2" role="status">
          <span className="text-sm text-muted-foreground">Your itineraries could not be loaded.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void trips.refetch()}>Try again</Button>
        </div>
      ) : trips.isSuccess && !options.length ? (
        <p className="text-sm text-muted-foreground">You have no itineraries to attach.</p>
      ) : (
        <p className="text-sm text-muted-foreground">Readers can open the itinerary when its visibility is public.</p>
      )}
    </div>
  );
}

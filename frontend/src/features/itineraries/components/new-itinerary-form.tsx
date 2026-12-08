'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { CountryRow } from '@/lib/api/types';
import { ApiRequestError } from '@/lib/api/types';
import { createItinerary } from '../api';
import type { ItineraryMetaValues } from '../validation';
import { ItineraryMetaForm } from './itinerary-meta-form';

/** ITN-01: create a private-by-default itinerary, then open its detail view. */
export function NewItineraryForm({
  countries,
  defaultStartDate,
}: {
  countries: CountryRow[];
  defaultStartDate: string;
}) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);

  const submit = async (values: ItineraryMetaValues) => {
    setCreating(true);
    try {
      const created = await createItinerary(values);
      toast.success('Itinerary created');
      router.push(`/itineraries/${created._id}`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        router.push('/login?next=%2Fitineraries%2Fnew');
        return;
      }
      throw error;
    } finally {
      setCreating(false);
    }
  };

  return (
    <ItineraryMetaForm
      mode="create"
      countries={countries}
      initial={{
        title: '',
        countries: [],
        startDate: defaultStartDate,
        visibility: 'private',
      }}
      submitLabel={creating ? 'Creating…' : 'Create itinerary'}
      onSubmit={submit}
      onCancelHref="/itineraries"
    />
  );
}

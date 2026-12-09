'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { CountryRow } from '@/lib/api/types';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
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
  const { redirectToLogin } = useAuth();

  const submit = async (values: ItineraryMetaValues) => {
    try {
      const created = await createItinerary(values);
      toast.success('Itinerary created');
      router.push(`/itineraries/${created._id}`);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirectToLogin();
        return;
      }
      throw error;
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
      submitLabel="Create itinerary"
      onSubmit={submit}
      onCancelHref="/itineraries"
    />
  );
}

import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serverApiFetch } from '@/lib/api/server';
import {
  FlightDetailView,
  type FlightBookingParams,
  type FlightDetail,
} from '@/features/flights/flight-detail';
import type { RawSearchParams } from '@/features/flight-search/params';

export const dynamic = 'force-dynamic';

const loadFlight = cache((id: string) =>
  serverApiFetch<FlightDetail>(`/api/flights/${encodeURIComponent(id)}`),
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const result = await loadFlight(id);
  const flight = result.data;
  if (!result.ok || !flight) return { title: 'Flight details' };

  return {
    title: `${flight.airline.name} ${flight.flightNumber} · ${flight.departureAirport.id} to ${flight.arrivalAirport.id}`,
    description: `${flight.departureAirport.name} to ${flight.arrivalAirport.name} in airport local time, with fares, seats remaining, baggage rules and cancellation tiers.`,
  };
}

export default async function FlightDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const result = await loadFlight(id);

  if (result.status === 404) notFound();
  if (!result.ok || !result.data) {
    throw new Error(result.error?.message ?? 'Could not load this flight.');
  }

  const bookingParams: FlightBookingParams = {
    adults: raw.adults,
    children: raw.children,
    infants: raw.infants,
    returnTo: raw.returnTo,
  };
  return <FlightDetailView flight={result.data} bookingParams={bookingParams} />;
}

import * as React from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { UserProfile } from '@/lib/api/types';
import type { HotelBookingDetail } from '../hotel-booking-model';

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

export function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

export class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

export const TRAVELER: UserProfile = {
  id: 'u1',
  name: 'Nour Hassan',
  email: 'nour@example.com',
  role: 'user',
  providerType: null,
  providerId: null,
  status: 'active',
  phone: null,
  preferredCurrency: 'USD',
  mustChangePassword: false,
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function bookingFixture(overrides: Partial<HotelBookingDetail> = {}): HotelBookingDetail {
  return {
    id: 'bk1',
    reference: 'HTL-7Q2K9M',
    status: 'confirmed',
    hotel: { id: 'hotel-1', name: 'Nile View Hotel', timeZone: 'Africa/Cairo' },
    checkIn: '2099-03-10',
    checkOut: '2099-03-13',
    checkInTime: '15:00',
    checkOutTime: '12:00',
    nights: 3,
    rooms: [
      {
        roomId: 'room-a',
        roomNumber: '101',
        pricePerNightMinor: 10000,
        nights: 3,
        guests: { adults: 2, children: 0 },
        subtotalMinor: 30000,
      },
      {
        roomId: 'room-b',
        roomNumber: '204',
        pricePerNightMinor: 8000,
        nights: 3,
        guests: { adults: 1, children: 1 },
        subtotalMinor: 24000,
      },
    ],
    guests: { adults: 3, children: 1 },
    totalMinor: 54000,
    createdAt: '2099-01-01T10:00:00.000Z',
    cancellationPreview: { allowed: true, daysRemaining: 12, refundPercent: 50, refundMinor: 27000, feeMinor: 27000 },
    ...overrides,
  };
}

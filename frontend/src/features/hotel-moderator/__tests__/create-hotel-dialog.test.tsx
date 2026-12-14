import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateHotelDialog, parseAmenities, toCreateHotelBody } from '../create-hotel-dialog';

const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toastMock }));

// The real selects wrap a cmdk popover; native selects keep the dialog flow testable.
vi.mock('@/components/shared/reference-selects', () => ({
  CountrySelect: ({ value, onChange }: { value?: string; onChange: (v: string) => void }) => (
    <select aria-label="Country" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">Pick</option>
      <option value="EG">Egypt</option>
      <option value="AE">United Arab Emirates</option>
    </select>
  ),
  CitySelect: ({
    value,
    onChange,
    countryCode,
    disabled,
  }: {
    value?: string;
    onChange: (v: string) => void;
    countryCode?: string;
    disabled?: boolean;
  }) => (
    <select
      aria-label="City"
      data-country={countryCode ?? ''}
      disabled={disabled}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Pick</option>
      <option value="cairo">Cairo</option>
      <option value="dubai">Dubai</option>
    </select>
  ),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText('Hotel name'), { target: { value: '  Nile View Hotel ' } });
  fireEvent.change(screen.getByLabelText('Street address'), { target: { value: '12 Corniche El Nil' } });
  fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'EG' } });
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'cairo' } });
  fireEvent.click(screen.getByRole('radio', { name: '4 stars' }));
}

describe('parseAmenities / toCreateHotelBody', () => {
  it('splits, trims and de-duplicates amenities', () => {
    expect(parseAmenities('Wi-Fi, pool,\n Pool , ,Breakfast')).toEqual(['Wi-Fi', 'pool', 'Breakfast']);
  });

  it('omits empty optional fields so the whitelist pipe accepts the body', () => {
    expect(
      toCreateHotelBody({
        name: ' A ',
        address: 'B',
        countryCode: 'EG',
        cityId: 'cairo',
        description: '  ',
        starClass: '3',
        amenities: '',
        checkInTime: '',
        checkOutTime: '12:00',
      }),
    ).toEqual({ name: 'A', address: 'B', countryCode: 'EG', cityId: 'cairo', starClass: 3, checkOutTime: '12:00' });
  });
});

describe('CreateHotelDialog', () => {
  beforeEach(() => {
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('blocks submission and lists every missing field', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<CreateHotelDialog />);
    fireEvent.click(screen.getByRole('button', { name: /add hotel/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Create hotel' }));

    expect(await screen.findByText('Hotel name is required.')).toBeInTheDocument();
    expect(screen.getByText('Choose a country.')).toBeInTheDocument();
    expect(screen.getByText('Choose a star class from 1 to 5.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Please fix the following fields' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the city locked until a country is chosen and clears it when the country changes', () => {
    render(<CreateHotelDialog />);
    fireEvent.click(screen.getByRole('button', { name: /add hotel/i }));
    const city = screen.getByLabelText('City') as HTMLSelectElement;
    expect(city).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'EG' } });
    expect(city).not.toBeDisabled();
    expect(city.dataset.country).toBe('EG');
    fireEvent.change(city, { target: { value: 'cairo' } });
    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'AE' } });
    expect(city.value).toBe('');
  });

  it('posts the trimmed DTO, toasts and calls onCreated', async () => {
    const onCreated = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ id: 'h1', name: 'Nile View Hotel' }, 201),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<CreateHotelDialog onCreated={onCreated} />);
    fireEvent.click(screen.getByRole('button', { name: /add hotel/i }));
    fillRequired();
    const amenities = screen.getByLabelText(/amenities/i);
    fireEvent.change(amenities, { target: { value: 'Wi-Fi' } });
    fireEvent.keyDown(amenities, { key: 'Enter' });
    fireEvent.change(amenities, { target: { value: 'Pool' } });
    fireEvent.keyDown(amenities, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Create hotel' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/hotels');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      name: 'Nile View Hotel',
      address: '12 Corniche El Nil',
      countryCode: 'EG',
      cityId: 'cairo',
      starClass: 4,
      amenities: ['Wi-Fi', 'Pool'],
    });
    expect(toastMock.success).toHaveBeenCalledWith('Nile View Hotel was created', expect.any(Object));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('maps backend VALIDATION_FAILED details onto the fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            statusCode: 400,
            error: 'VALIDATION_FAILED',
            message: 'The hotel location is not valid.',
            details: [{ field: 'cityId', issue: 'is not in EG' }],
          },
          400,
        ),
      ),
    );
    render(<CreateHotelDialog />);
    fireEvent.click(screen.getByRole('button', { name: /add hotel/i }));
    fillRequired();
    fireEvent.click(screen.getByRole('button', { name: 'Create hotel' }));

    expect(await screen.findByText('is not in EG')).toBeInTheDocument();
    expect(screen.getByText('The hotel location is not valid.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

import { describe, expect, it } from 'vitest';
import {
  aliasRedirectQuery,
  bookHref,
  buildSearchQuery,
  isCompleteSearch,
  priceRangeIssue,
  readBookInput,
  readSearchInput,
  resultsHref,
  sanitizeReturnTo,
} from '../params';

const OUTBOUND_FLIGHT = '6708f1a1c2b3d4e5f6071829';
const OUTBOUND_CABIN = '6708f1a1c2b3d4e5f607182a';
const RETURN_FLIGHT = '6708f1a1c2b3d4e5f607182b';
const RETURN_CABIN = '6708f1a1c2b3d4e5f607182c';

const ROUTE = {
  departureAirportId: 'CAI',
  arrivalAirportId: 'JFK',
  departureDate: '2026-12-01',
};

describe('flight search params (FLT-11, FLT-12, FLT-15)', () => {
  it('rewrites ?from=/?to= bookmarks to the canonical airport params', () => {
    const canonical = aliasRedirectQuery({
      from: 'cai',
      to: 'jfk',
      adults: '2',
      departureDate: '2026-12-01',
    });

    expect(canonical).not.toBeNull();
    const params = new URLSearchParams(canonical ?? '');
    expect(params.get('departureAirportId')).toBe('CAI');
    expect(params.get('arrivalAirportId')).toBe('JFK');
    expect(params.get('adults')).toBe('2');
    expect(params.get('departureDate')).toBe('2026-12-01');
    expect(params.has('from')).toBe(false);
    expect(params.has('to')).toBe(false);
  });

  it('leaves an already canonical URL alone', () => {
    expect(aliasRedirectQuery({ departureAirportId: 'CAI' })).toBeNull();
    expect(aliasRedirectQuery({})).toBeNull();
  });

  it('defaults a hand-edited URL to a valid, bounded search', () => {
    const input = readSearchInput({});
    expect(input).toMatchObject({
      departureAirportId: '',
      arrivalAirportId: '',
      departureDate: '',
      returnDate: '',
      adults: 1,
      children: 0,
      infants: 0,
      cabinClass: '',
      minPriceMinor: null,
      maxPriceMinor: null,
      sort: 'price',
      page: 1,
      returnPage: 1,
    });
    expect(isCompleteSearch(input)).toBe(false);
  });

  it('clamps passenger composition to the backend rules', () => {
    const input = readSearchInput({ ...ROUTE, adults: '2', children: '1', infants: '3' });
    expect(input.adults).toBe(2);
    expect(input.children).toBe(1);
    expect(input.infants).toBe(2);
    expect(input.adults + input.children + input.infants).toBeLessThanOrEqual(9);
  });

  it('rejects a price range whose minimum is above its maximum', () => {
    const input = readSearchInput({ ...ROUTE, minPriceMinor: '9000', maxPriceMinor: '1000' });
    expect(priceRangeIssue(input)).toBe(
      'The minimum price cannot be greater than the maximum price.',
    );
    expect(priceRangeIssue(readSearchInput(ROUTE))).toBeNull();
  });

  it('builds the exact backend query without a passengers field', () => {
    const input = readSearchInput({
      ...ROUTE,
      returnDate: '2026-12-05',
      adults: '2',
      children: '1',
      infants: '1',
      sort: 'duration',
      page: '2',
      returnPage: '3',
    });
    const query = buildSearchQuery(input);

    expect(query.get('departureAirportId')).toBe('CAI');
    expect(query.get('arrivalAirportId')).toBe('JFK');
    expect(query.get('returnDate')).toBe('2026-12-05');
    expect(query.get('sort')).toBe('duration');
    expect(query.get('page')).toBe('2');
    expect(query.get('returnPage')).toBe('3');
    expect(query.has('passengers')).toBe(false);
  });

  it('omits the default sort and returnPage without a return date', () => {
    const query = buildSearchQuery(readSearchInput(ROUTE));
    expect(query.has('sort')).toBe(false);
    expect(query.has('returnPage')).toBe(false);
    expect(query.has('returnDate')).toBe(false);
  });

  it('keeps the current search as the recovery href', () => {
    const href = resultsHref(readSearchInput({ ...ROUTE, adults: '2' }));
    expect(href.startsWith('/flights?')).toBe(true);
    expect(href).toContain('departureAirportId=CAI');
    expect(href).toContain('adults=2');
  });

  it('keeps pagination independent of the nine-passenger cap', () => {
    const input = readSearchInput({
      ...ROUTE,
      returnDate: '2026-12-05',
      page: '42',
      returnPage: '120',
    });
    expect(input.page).toBe(42);
    expect(input.returnPage).toBe(120);
    expect(readSearchInput({ ...ROUTE, page: '0' }).page).toBe(1);
  });
});

describe('flight booking handoff params (FLT-22)', () => {
  const valid = {
    outboundFlightId: OUTBOUND_FLIGHT,
    outboundCabinId: OUTBOUND_CABIN,
    returnFlightId: RETURN_FLIGHT,
    returnCabinId: RETURN_CABIN,
    adults: '2',
    children: '0',
    infants: '1',
    returnTo: '/flights?departureAirportId=CAI',
  };

  it('reads a complete round-trip handoff', () => {
    expect(readBookInput(valid)).toEqual({
      outboundFlightId: OUTBOUND_FLIGHT,
      outboundCabinId: OUTBOUND_CABIN,
      returnFlightId: RETURN_FLIGHT,
      returnCabinId: RETURN_CABIN,
      adults: 2,
      children: 0,
      infants: 1,
      returnTo: '/flights?departureAirportId=CAI',
    });
  });

  it('requires both a flight and a cabin, and both return halves', () => {
    expect(readBookInput({ outboundFlightId: OUTBOUND_FLIGHT })).toBeNull();
    expect(
      readBookInput({
        outboundFlightId: OUTBOUND_FLIGHT,
        outboundCabinId: OUTBOUND_CABIN,
        returnFlightId: RETURN_FLIGHT,
      }),
    ).toBeNull();
    expect(
      readBookInput({
        outboundFlightId: 'not-an-object-id',
        outboundCabinId: OUTBOUND_CABIN,
      }),
    ).toBeNull();
  });

  it('never trusts an external returnTo', () => {
    expect(sanitizeReturnTo('https://evil.example/flights')).toBeNull();
    expect(sanitizeReturnTo('//evil.example/flights')).toBeNull();
    expect(sanitizeReturnTo('/bookings')).toBeNull();
    expect(sanitizeReturnTo('/flights?from=CAI')).toBe('/flights?from=CAI');

    const input = readBookInput({ ...valid, returnTo: 'https://evil.example' });
    expect(input?.returnTo).toBeNull();
  });

  it('rebuilds the same handoff URL for the login round trip', () => {
    const input = readBookInput(valid);
    expect(input).not.toBeNull();
    const href = bookHref(input!);
    const params = new URLSearchParams(href.split('?')[1] ?? '');

    expect(href.startsWith('/flights/book?')).toBe(true);
    expect(params.get('outboundFlightId')).toBe(OUTBOUND_FLIGHT);
    expect(params.get('outboundCabinId')).toBe(OUTBOUND_CABIN);
    expect(params.get('returnFlightId')).toBe(RETURN_FLIGHT);
    expect(params.get('returnCabinId')).toBe(RETURN_CABIN);
    expect(params.get('adults')).toBe('2');
    expect(params.get('infants')).toBe('1');
    expect(params.get('returnTo')).toBe('/flights?departureAirportId=CAI');
  });

  it("accepts P3's /flights/[id] Select cabin deep link", () => {
    expect(
      readBookInput({ flightId: OUTBOUND_FLIGHT, cabinId: OUTBOUND_CABIN }),
    ).toEqual({
      outboundFlightId: OUTBOUND_FLIGHT,
      outboundCabinId: OUTBOUND_CABIN,
      returnFlightId: '',
      returnCabinId: '',
      adults: 1,
      children: 0,
      infants: 0,
      returnTo: null,
    });
  });
});

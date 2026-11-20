import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { qualifyingRooms, rankHotels, SearchCandidate } from '../../../src/hotel-bookings/search/hotel-search';

const room = (maxOccupancy: number, pricePerNightMinor: number) => ({ maxOccupancy, pricePerNightMinor });
const hotel = (hotelId: string, freeRooms: SearchCandidate['freeRooms'], ratingAvg = 0, ratingCount = 0): SearchCandidate => ({
  hotelId,
  freeRooms,
  ratingAvg,
  ratingCount,
});

describe('qualifyingRooms', () => {
  it('needs at least as many free rooms as requested', () => {
    expect(qualifyingRooms([room(4, 100)], 2, 2)).toEqual([]);
  });

  it('one room: only rooms that alone hold the guests qualify', () => {
    const small = room(2, 50);
    const big = room(4, 90);
    expect(qualifyingRooms([small, big], 1, 3)).toEqual([big]);
  });

  it('several rooms: a small room qualifies when the largest other rooms make up the rest', () => {
    const single = room(1, 40);
    const family = room(4, 120);
    expect(qualifyingRooms([single, family], 2, 5)).toEqual([single, family]);
  });

  it('no room qualifies when even the largest rooms cannot hold the guests', () => {
    expect(qualifyingRooms([room(1, 1), room(2, 1), room(3, 1)], 2, 6)).toEqual([]);
  });

  it('a room is not paired with itself', () => {
    expect(qualifyingRooms([room(3, 1), room(1, 1)], 2, 6)).toEqual([]);
  });
});

describe('rankHotels', () => {
  const base = { guests: 2, rooms: 1 };

  it('prices a hotel by its cheapest qualifying room, not its cheapest free room', () => {
    // The 30 room cannot hold 3 guests, so the hotel's price is 90.
    const [match] = rankHotels([hotel('h1', [room(1, 30), room(3, 90)])], { ...base, guests: 3 });
    expect(match.priceMinor).toBe(90);
  });

  it('applies the price filter inclusively on that price', () => {
    const hotels = [hotel('h1', [room(2, 100)]), hotel('h2', [room(2, 200)]), hotel('h3', [room(2, 300)])];
    const ids = rankHotels(hotels, { ...base, minPriceMinor: 100, maxPriceMinor: 200 }).map((m) => m.hotelId);
    expect(ids).toEqual(['h1', 'h2']);
  });

  it('a cheap non-qualifying room does not pull a hotel into the price range', () => {
    const hotels = [hotel('h1', [room(1, 30), room(3, 500)])];
    expect(rankHotels(hotels, { ...base, guests: 3, maxPriceMinor: 100 })).toEqual([]);
  });

  it('excludes unrated hotels when a rating filter is set, and keeps them otherwise', () => {
    const hotels = [hotel('rated', [room(2, 100)], 4.2, 10), hotel('unrated', [room(2, 100)])];
    expect(rankHotels(hotels, { ...base, minRating: 1 }).map((m) => m.hotelId)).toEqual(['rated']);
    expect(rankHotels(hotels, base)).toHaveLength(2);
  });

  it('applies the minimum rating inclusively', () => {
    const hotels = [hotel('a', [room(2, 1)], 4, 3), hotel('b', [room(2, 1)], 3.9, 3)];
    expect(rankHotels(hotels, { ...base, minRating: 4 }).map((m) => m.hotelId)).toEqual(['a']);
  });

  it('sorts by price ascending by default', () => {
    const hotels = [hotel('b', [room(2, 200)]), hotel('a', [room(2, 100)])];
    expect(rankHotels(hotels, base).map((m) => m.hotelId)).toEqual(['a', 'b']);
  });

  it('sorts by rating, best first by default, and honours an explicit order', () => {
    const hotels = [hotel('low', [room(2, 1)], 2, 1), hotel('high', [room(2, 1)], 5, 1)];
    expect(rankHotels(hotels, { ...base, sort: 'rating' }).map((m) => m.hotelId)).toEqual(['high', 'low']);
    expect(rankHotels(hotels, { ...base, sort: 'rating', order: 'asc' }).map((m) => m.hotelId)).toEqual(['low', 'high']);
  });

  it('breaks ties by hotel id so pages are stable', () => {
    const hotels = [hotel('c', [room(2, 100)]), hotel('a', [room(2, 100)]), hotel('b', [room(2, 100)])];
    expect(rankHotels(hotels, base).map((m) => m.hotelId)).toEqual(['a', 'b', 'c']);
  });

  it('reports the free room count', () => {
    expect(rankHotels([hotel('h', [room(2, 1), room(1, 1)])], base)[0].freeRoomCount).toBe(2);
  });

  it.each([
    [{ guests: 0, rooms: 1 }, 'guests'],
    [{ guests: 2, rooms: 0 }, 'rooms'],
    [{ guests: 2, rooms: 1, minPriceMinor: 300, maxPriceMinor: 100 }, 'minPriceMinor'],
    [{ guests: 2, rooms: 1, minRating: 6 }, 'minRating'],
  ])('rejects invalid criteria %p', (criteria, field) => {
    try {
      rankHotels([], criteria);
      throw new Error('expected a failure');
    } catch (err) {
      expect((err as HotelFailure).code).toBe('VALIDATION_FAILED');
      expect((err as HotelFailure).details[0].field).toBe(field);
    }
  });
});

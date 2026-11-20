import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CreateHotelBookingDto } from '../../../src/hotel-bookings/dto/create-hotel-booking.dto';
import { CreateReviewDto, ReplyToReviewDto } from '../../../src/hotel-bookings/dto/review.dto';
import { SearchHotelsQueryDto } from '../../../src/hotel-bookings/dto/search-hotels.dto';

async function errorsOf<T extends object>(cls: new () => T, plain: object): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, plain), { whitelist: true, forbidNonWhitelisted: true });
  const flatten = (list: typeof errors, prefix = ''): string[] =>
    list.flatMap((e) => [
      ...(e.constraints ? [`${prefix}${e.property}`] : []),
      ...flatten(e.children ?? [], `${prefix}${e.property}.`),
    ]);
  return flatten(errors);
}

const hold = {
  hotelId: '6740a1f2c3d4e5f6a7b8c9d0',
  checkIn: '2026-12-10',
  checkOut: '2026-12-13',
  rooms: [{ roomId: '6740a1f2c3d4e5f6a7b8c9d1', adults: 2, childAges: [7] }],
};

describe('CreateHotelBookingDto', () => {
  it('accepts a valid hold body', async () => {
    expect(await errorsOf(CreateHotelBookingDto, hold)).toEqual([]);
  });

  it('rejects a child aged 18', async () => {
    const body = { ...hold, rooms: [{ ...hold.rooms[0], childAges: [18] }] };
    expect(await errorsOf(CreateHotelBookingDto, body)).toEqual(['rooms.0.childAges']);
  });

  it('rejects the same room twice', async () => {
    const body = { ...hold, rooms: [hold.rooms[0], hold.rooms[0]] };
    expect(await errorsOf(CreateHotelBookingDto, body)).toContain('rooms');
  });

  it('rejects an empty room list and a malformed date', async () => {
    const errors = await errorsOf(CreateHotelBookingDto, { ...hold, checkIn: '10/12/2026', rooms: [] });
    expect(errors).toEqual(expect.arrayContaining(['checkIn', 'rooms']));
  });

  it('rejects a client-sent price (unknown fields are refused)', async () => {
    expect(await errorsOf(CreateHotelBookingDto, { ...hold, totalMinor: 1 })).toContain('totalMinor');
  });
});

describe('SearchHotelsQueryDto', () => {
  const query = { checkIn: '2026-12-10', checkOut: '2026-12-13', guests: '2' };

  it('rejects a search with neither city nor country', async () => {
    expect(await errorsOf(SearchHotelsQueryDto, query)).toEqual(expect.arrayContaining(['cityId', 'countryCode']));
  });

  it('accepts a city alone and defaults rooms to 1, converting query strings to numbers', async () => {
    const dto = plainToInstance(SearchHotelsQueryDto, { ...query, cityId: 'cairo' });
    expect(await validate(dto)).toEqual([]);
    expect(dto.rooms).toBe(1);
    expect(dto.guests).toBe(2);
  });

  it('accepts a country alone', async () => {
    expect(await errorsOf(SearchHotelsQueryDto, { ...query, countryCode: 'EG' })).toEqual([]);
  });

  it('rejects a minimum rating above 5', async () => {
    expect(await errorsOf(SearchHotelsQueryDto, { ...query, cityId: 'cairo', minRating: '6' })).toEqual(['minRating']);
  });
});

describe('review DTOs', () => {
  it('rejects a comment of 1001 characters', async () => {
    expect(await errorsOf(CreateReviewDto, { rating: 5, comment: 'x'.repeat(1001) })).toEqual(['comment']);
  });

  it('accepts a rating without a comment and rejects a fractional rating', async () => {
    expect(await errorsOf(CreateReviewDto, { rating: 4 })).toEqual([]);
    expect(await errorsOf(CreateReviewDto, { rating: 4.5 })).toEqual(['rating']);
  });

  it('rejects a whitespace-only reply', async () => {
    expect(await errorsOf(ReplyToReviewDto, { body: '   ' })).toEqual(['body']);
  });
});

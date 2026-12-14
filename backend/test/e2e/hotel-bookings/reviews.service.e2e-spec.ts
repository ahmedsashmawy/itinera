import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose, { Connection, Types } from 'mongoose';

import { HotelFailure } from '../../../src/hotel-bookings/hotel-failure';
import { HotelRecord } from '../../../src/hotel-bookings/hotel-fields';
import { accessService, addHotel, addModerator, addRoom, addUser, BookingTestKit, bookingKit, clearModels, registerModels, TestModels } from './fixtures';
import { HotelReviewsService } from '../../../src/hotel-bookings/reviews/reviews.service';

jest.setTimeout(120_000);

let replSet: MongoMemoryReplSet;
let conn: Connection;
let models: TestModels;
let kit: BookingTestKit;
let reviews: HotelReviewsService;

const alice = new Types.ObjectId();
const bob = new Types.ObjectId();
const AFTER_STAYS = new Date('2031-01-01T00:00:00Z');

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  conn = await mongoose.createConnection(replSet.getUri('reviews_test')).asPromise();
  models = await registerModels(conn);
});

afterAll(async () => {
  await conn?.close();
  await replSet?.stop();
});

beforeEach(async () => {
  await clearModels(models);
  kit = bookingKit(conn, models);
  reviews = new HotelReviewsService(models.reviews, models.hotels, models.users, kit.bookingService, kit.transactions, accessService(models));
});

async function failureOf(promise: Promise<unknown>): Promise<HotelFailure> {
  try {
    await promise;
  } catch (err) {
    expect(err).toBeInstanceOf(HotelFailure);
    return err as HotelFailure;
  }
  throw new Error('expected a failure');
}

let stayMonth = 0;

/** A Confirmed stay in 2030; reviewing it with `now` after 2030 completes it lazily. */
async function confirmedStay(userId: Types.ObjectId, hotel: HotelRecord, roomCount = 1): Promise<string> {
  stayMonth += 1;
  const month = String((stayMonth % 12) + 1).padStart(2, '0');
  const rooms = [];
  for (let i = 0; i < roomCount; i++) rooms.push(await addRoom(models, hotel._id));
  const hold = await kit.bookingService.createHold(userId, {
    hotelId: String(hotel._id),
    checkIn: `2030-${month}-10`,
    checkOut: `2030-${month}-12`,
    rooms: rooms.map((room) => ({ roomId: String(room._id), adults: 1, childAges: [] })),
  });
  await kit.confirmPaid(hold.id);
  return hold.id;
}

const ratingOf = async (hotelId: Types.ObjectId) => {
  const hotel = await models.hotels.findById(hotelId).lean();
  return { avg: hotel?.ratingAvg, count: hotel?.ratingCount };
};

describe('createReview (HTL-23)', () => {
  it('is refused before check-out has passed (REVIEW_NOT_ELIGIBLE)', async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    const failure = await failureOf(reviews.createReview(booking, alice, { rating: 5 }, new Date('2030-01-01T00:00:00Z')));
    expect(failure.code).toBe('REVIEW_NOT_ELIGIBLE');
    expect(failure.details[0].currentStatus).toBe('confirmed');
    expect(await models.reviews.countDocuments()).toBe(0);
  });

  it('completes a finished stay lazily, then accepts the review', async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    const review = await reviews.createReview(booking, alice, { rating: 4, comment: '  Lovely view.  ' }, AFTER_STAYS);
    expect(review).toMatchObject({ rating: 4, comment: 'Lovely view.', bookingId: booking });
    expect((await models.bookings.findById(booking).lean())?.status).toBe('completed');
  });

  it('one review per reservation, even when it has several rooms', async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel, 3);
    await reviews.createReview(booking, alice, { rating: 5 }, AFTER_STAYS);
    const failure = await failureOf(reviews.createReview(booking, alice, { rating: 1 }, AFTER_STAYS));
    expect(failure.code).toBe('DUPLICATE');
    expect(await models.reviews.countDocuments()).toBe(1);
    expect(await ratingOf(hotel._id)).toEqual({ avg: 5, count: 1 });
  });

  it("another user cannot review someone else's reservation", async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    expect((await failureOf(reviews.createReview(booking, bob, { rating: 5 }, AFTER_STAYS))).code).toBe('NOT_FOUND');
  });

  it.each([0, 6, 3.5])('rejects rating %p', async (rating) => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    expect((await failureOf(reviews.createReview(booking, alice, { rating }, AFTER_STAYS))).code).toBe('VALIDATION_FAILED');
  });

  it('rejects a comment over 1000 characters', async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    const failure = await failureOf(reviews.createReview(booking, alice, { rating: 5, comment: 'x'.repeat(1001) }, AFTER_STAYS));
    expect(failure.details[0].field).toBe('comment');
  });
});

describe('rating recalculation (HTL-23)', () => {
  it('is correct after create, edit and delete', async () => {
    const hotel = await addHotel(models);
    const first = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    await reviews.createReview(await confirmedStay(bob, hotel), bob, { rating: 2 }, AFTER_STAYS);
    expect(await ratingOf(hotel._id)).toEqual({ avg: 3.5, count: 2 });

    await reviews.updateReview(first.id, alice, { rating: 4 });
    expect(await ratingOf(hotel._id)).toEqual({ avg: 3, count: 2 });

    await reviews.deleteReview(first.id, alice);
    expect(await ratingOf(hotel._id)).toEqual({ avg: 2, count: 1 });
  });

  it('rounds the average to 2 decimals', async () => {
    const hotel = await addHotel(models);
    for (const [user, rating] of [[alice, 5], [bob, 4], [new Types.ObjectId(), 4]] as const) {
      await reviews.createReview(await confirmedStay(user, hotel), user, { rating }, AFTER_STAYS);
    }
    expect(await ratingOf(hotel._id)).toEqual({ avg: 4.33, count: 3 });
  });

  it('excludes hidden reviews from the average', async () => {
    const hotel = await addHotel(models);
    const hidden = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 1 }, AFTER_STAYS);
    await reviews.createReview(await confirmedStay(bob, hotel), bob, { rating: 5 }, AFTER_STAYS);
    await models.reviews.updateOne({ _id: hidden.id }, { $set: { isHidden: true } });
    await reviews.recalculateHotelRating(hotel._id, null);
    expect(await ratingOf(hotel._id)).toEqual({ avg: 5, count: 1 });
  });
});

describe('updateReview and deleteReview', () => {
  it('only the author can edit or delete', async () => {
    const hotel = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    expect((await failureOf(reviews.updateReview(review.id, bob, { rating: 1 }))).code).toBe('FORBIDDEN');
    expect((await failureOf(reviews.deleteReview(review.id, bob))).code).toBe('FORBIDDEN');
    expect(await models.reviews.countDocuments()).toBe(1);
  });

  it('edits the comment, removes it with null, and refuses an empty edit', async () => {
    const hotel = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5, comment: 'Great' }, AFTER_STAYS);
    expect((await reviews.updateReview(review.id, alice, { comment: 'Even better' })).comment).toBe('Even better');
    expect((await reviews.updateReview(review.id, alice, { comment: null })).comment).toBeUndefined();
    expect((await failureOf(reviews.updateReview(review.id, alice, {}))).code).toBe('VALIDATION_FAILED');
  });

  it('a missing review is NOT_FOUND', async () => {
    expect((await failureOf(reviews.deleteReview(new Types.ObjectId(), alice))).code).toBe('NOT_FOUND');
  });
});

describe('review authors (ACC-12)', () => {
  it('shows the author by name, and a deactivated author as "Deleted user"', async () => {
    const hotel = await addHotel(models);
    await addUser(models, { _id: alice, name: 'Nour Hassan' });
    await addUser(models, { _id: bob, name: 'Omar Adel', status: 'deactivated' });
    const created = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    await reviews.createReview(await confirmedStay(bob, hotel), bob, { rating: 4 }, AFTER_STAYS);

    expect(created.author).toBe('Nour Hassan');
    const authors = (await reviews.listHotelReviews(hotel._id)).data.map((r) => r.author);
    expect(authors).toEqual(['Deleted user', 'Nour Hassan']);
  });
});

describe('reviewForBooking (HTL-23/24)', () => {
  it('returns the one review of my booking without scanning the hotel list', async () => {
    const hotel = await addHotel(models);
    const booking = await confirmedStay(alice, hotel);
    const created = await reviews.createReview(booking, alice, { rating: 5, comment: 'Great' }, AFTER_STAYS);

    expect(await reviews.reviewForBooking(booking, alice)).toEqual(created);
  });

  it('returns null before the stay is reviewed, and NOT_FOUND for someone else’s booking', async () => {
    const hotel = await addHotel(models);
    const unreviewed = await confirmedStay(alice, hotel);
    expect(await reviews.reviewForBooking(unreviewed, alice)).toBeNull();

    const reviewed = await confirmedStay(bob, hotel);
    await reviews.createReview(reviewed, bob, { rating: 4 }, AFTER_STAYS);
    expect((await failureOf(reviews.reviewForBooking(reviewed, alice))).code).toBe('NOT_FOUND');
  });

  it('a missing booking is NOT_FOUND', async () => {
    expect((await failureOf(reviews.reviewForBooking(new Types.ObjectId(), alice))).code).toBe('NOT_FOUND');
  });
});

describe('listHotelReviews (HTL-24)', () => {
  it('returns the rating summary and reviews newest first, hidden excluded, 10 per page', async () => {
    const hotel = await addHotel(models);
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      const user = new Types.ObjectId();
      ids.push((await reviews.createReview(await confirmedStay(user, hotel), user, { rating: 4 }, AFTER_STAYS)).id);
    }
    await models.reviews.updateOne({ _id: ids[11] }, { $set: { isHidden: true } });

    const first = await reviews.listHotelReviews(hotel._id, 1);
    // The direct hide above skips the recalculation, so the stored summary still counts 12.
    expect(first.meta).toEqual({ page: 1, limit: 10, total: 11, totalPages: 2, ratingAvg: 4, ratingCount: 12 });
    expect(first.data[0].id).toBe(ids[10]);
    expect(first.data.map((r) => r.id)).not.toContain(ids[11]);

    const second = await reviews.listHotelReviews(hotel._id, 2);
    expect(second.data.map((r) => r.id)).toEqual([ids[0]]);
  });

  it('an unknown hotel is NOT_FOUND; a hotel without reviews is an empty page', async () => {
    expect((await failureOf(reviews.listHotelReviews(new Types.ObjectId()))).code).toBe('NOT_FOUND');
    const hotel = await addHotel(models);
    expect(await reviews.listHotelReviews(hotel._id)).toEqual({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, ratingAvg: 0, ratingCount: 0 },
    });
  });
});

describe('replyToReview (HTL-26, bonus)', () => {
  it("the hotel's moderator replies once; a second reply is refused", async () => {
    const hotel = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    const replied = await reviews.replyToReview(review.id, await addModerator(models, hotel._id), '  Thank you!  ');
    expect(replied.reply?.body).toBe('Thank you!');
    expect((await failureOf(reviews.replyToReview(review.id, await addModerator(models, hotel._id), 'Again'))).code).toBe('DUPLICATE');
  });

  it("a moderator of another hotel cannot reply", async () => {
    const hotel = await addHotel(models);
    const other = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    // P5's HotelAccessService raises AppError, not HotelFailure.
    await expect(reviews.replyToReview(review.id, await addModerator(models, other._id), 'Hi')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('rejects an empty or over-long reply', async () => {
    const hotel = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    expect((await failureOf(reviews.replyToReview(review.id, await addModerator(models, hotel._id), '   '))).code).toBe('VALIDATION_FAILED');
    expect((await failureOf(reviews.replyToReview(review.id, await addModerator(models, hotel._id), 'x'.repeat(501)))).code).toBe(
      'VALIDATION_FAILED',
    );
  });

  it('a hidden review cannot be replied to, and its reply is hidden with it in the list', async () => {
    const hotel = await addHotel(models);
    const review = await reviews.createReview(await confirmedStay(alice, hotel), alice, { rating: 5 }, AFTER_STAYS);
    await reviews.replyToReview(review.id, await addModerator(models, hotel._id), 'Thanks');
    await models.reviews.updateOne({ _id: review.id }, { $set: { isHidden: true } });

    expect((await reviews.listHotelReviews(hotel._id)).data).toEqual([]);
    expect((await failureOf(reviews.replyToReview(review.id, await addModerator(models, hotel._id), 'Again'))).code).toBe('NOT_FOUND');
  });
});

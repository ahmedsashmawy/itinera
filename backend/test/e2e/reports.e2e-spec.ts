import { Types } from 'mongoose';

import { Agent, Harness, createAdmin, createHarness, registerUser, resetDatabase } from './harness';

describe('Reports and moderation (P2: GEN-09, GEN-10)', () => {
  let harness: Harness;
  let admin: Agent;
  let reporter: Awaited<ReturnType<typeof registerUser>>;

  beforeAll(async () => {
    harness = await createHarness();
  });

  afterAll(async () => {
    await harness?.close();
  });

  beforeEach(async () => {
    await resetDatabase(harness.connection);
    admin = await createAdmin(harness);
    reporter = await registerUser(harness);
  });

  async function makePost(): Promise<Types.ObjectId> {
    const id = new Types.ObjectId();
    await harness.connection.collection('posts').insertOne({
      _id: id,
      authorId: new Types.ObjectId(),
      title: 'A post',
      body: 'Body',
      status: 'published',
      isHidden: false,
      likeCount: 2,
      commentCount: 1,
      score: 3,
      createdAt: new Date(),
    });
    return id;
  }

  it('GEN-09 reports once per item and rejects a duplicate with 409 DUPLICATE', async () => {
    const postId = await makePost();
    const created = await reporter.agent
      .post('/api/reports')
      .send({ targetType: 'post', targetId: postId.toString(), reason: 'Spam' })
      .expect(201);
    expect(created.body.status).toBe('open');
    expect(created.body.target).toMatchObject({ exists: true, type: 'post' });

    const duplicate = await reporter.agent
      .post('/api/reports')
      .send({ targetType: 'post', targetId: postId.toString(), reason: 'Again' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toBe('DUPLICATE');
  });

  it('GEN-10 dismiss keeps content, hide limits it and a conflicting decision is 409', async () => {
    const postId = await makePost();
    const report = await reporter.agent
      .post('/api/reports')
      .send({ targetType: 'post', targetId: postId.toString(), reason: 'Spam' })
      .expect(201);
    const id = report.body._id;

    const list = await admin.get('/api/admin/reports').expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta).toMatchObject({ total: 1, limit: 10 });

    const dismissed = await admin
      .patch(`/api/admin/reports/${id}`)
      .send({ action: 'dismiss' })
      .expect(200);
    expect(dismissed.body.status).toBe('dismissed');
    expect((await harness.connection.collection('posts').findOne({ _id: postId }))?.isHidden).toBe(false);

    const conflict = await admin.patch(`/api/admin/reports/${id}`).send({ action: 'delete' });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error).toBe('VERSION_CONFLICT');
    expect(conflict.body.details).toEqual([{ currentStatus: 'dismissed' }]);

    const repeat = await admin.patch(`/api/admin/reports/${id}`).send({ action: 'dismiss' }).expect(200);
    expect(repeat.body.status).toBe('dismissed');
  });

  it('GEN-10 hiding a review recalculates the hotel rating from remaining reviews', async () => {
    const hotelId = new Types.ObjectId();
    await harness.connection.collection('hotels').insertOne({
      _id: hotelId,
      name: 'Hotel',
      isActive: true,
      ratingAvg: 4,
      ratingCount: 2,
    });
    const hiddenReviewId = new Types.ObjectId();
    await harness.connection.collection('reviews').insertOne({
      _id: hiddenReviewId,
      hotelId,
      userId: new Types.ObjectId(),
      bookingId: new Types.ObjectId(),
      rating: 5,
      isHidden: false,
      createdAt: new Date(),
    });
    await harness.connection.collection('reviews').insertOne({
      _id: new Types.ObjectId(),
      hotelId,
      userId: new Types.ObjectId(),
      bookingId: new Types.ObjectId(),
      rating: 3,
      isHidden: false,
      createdAt: new Date(),
    });

    await admin.patch(`/api/admin/content/review/${hiddenReviewId.toString()}/hide`).expect(200);
    // GEN-07: a direct hide is auditable like a direct delete.
    const hideAudit = await harness.connection
      .collection('audit_logs')
      .findOne({ action: 'content_hidden', targetId: hiddenReviewId });
    expect(hideAudit).toMatchObject({ targetType: 'review', metadata: { contentType: 'review' } });

    const hotel = await harness.connection.collection('hotels').findOne({ _id: hotelId });
    expect(hotel).toMatchObject({ ratingAvg: 3, ratingCount: 1 });

    // Deleting the remaining review leaves an unrated hotel.
    const remaining = await harness.connection.collection('reviews').findOne({ isHidden: { $ne: true } });
    await admin.delete(`/api/admin/content/review/${remaining?._id.toString()}`).expect(200);
    const cleared = await harness.connection.collection('hotels').findOne({ _id: hotelId });
    expect(cleared).toMatchObject({ ratingAvg: 0, ratingCount: 0 });
  });

  it('GEN-10 deleting a comment lowers the parent post commentCount and score', async () => {
    const postId = await makePost();
    const commentId = new Types.ObjectId();
    await harness.connection.collection('comments').insertOne({
      _id: commentId,
      postId,
      authorId: new Types.ObjectId(),
      body: 'Nice',
      isHidden: false,
      createdAt: new Date(),
    });

    await admin.delete(`/api/admin/content/comment/${commentId.toString()}`).expect(200);

    const post = await harness.connection.collection('posts').findOne({ _id: postId });
    expect(post).toMatchObject({ commentCount: 0, score: 2 });
  });
});

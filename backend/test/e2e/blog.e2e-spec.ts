import { Types } from 'mongoose';
import { Agent, Harness, createAdmin, createHarness, newAgent, registerUser } from './harness';

process.env.STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_blog_e2e_only';
delete process.env.STRIPE_SECRET_KEY;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);

let harness: Harness;
let author: Agent;
let authorId: string;
let authorName: string;
let reader: Agent;

beforeAll(async () => {
  harness = await createHarness();
  const writer = await registerUser(harness, { name: 'Blog Author' });
  author = writer.agent;
  authorId = writer.id;
  authorName = 'Blog Author';
  const fan = await registerUser(harness, { name: 'Blog Reader' });
  reader = fan.agent;
});

afterAll(async () => {
  await harness.close();
});

async function createPost(
  agent: Agent,
  overrides: Partial<{ title: string; body: string; tags: string[]; status: 'draft' | 'published' }> = {},
): Promise<Record<string, unknown>> {
  const response = await agent
    .post('/api/posts')
    .send({
      title: overrides.title ?? 'A post about Kyoto',
      body: overrides.body ?? 'The temples open early.',
      tags: overrides.tags ?? ['japan', 'kyoto'],
      status: overrides.status ?? 'draft',
    })
    .expect(201);
  return response.body as Record<string, unknown>;
}

function uniqueTag(prefix = 'tag'): string {
  return `${prefix}-${new Types.ObjectId().toHexString().slice(-8)}`;
}

describe('blog posts (BLG-01..04)', () => {
  it('creates a draft that is invisible to guests and other users', async () => {
    const post = await createPost(author, { title: 'My draft' });
    expect(post).toMatchObject({
      title: 'My draft',
      status: 'draft',
      likeCount: 0,
      commentCount: 0,
      score: 0,
      author: { id: authorId, name: authorName },
    });

    const guest = newAgent(harness);
    await guest.get(`/api/posts/${post.id}`).expect(404);
    await reader.get(`/api/posts/${post.id}`).expect(404);

    const list = await guest.get('/api/posts').expect(200);
    expect(list.body.data.map((row: { id: string }) => row.id)).not.toContain(post.id);
  });

  it('publishes with a PATCH and then appears publicly with its body', async () => {
    const draft = await createPost(author, { title: 'Publish me' });
    const published = await author
      .patch(`/api/posts/${draft.id}`)
      .send({ status: 'published' })
      .expect(200);
    expect(published.body.status).toBe('published');

    const guest = newAgent(harness);
    const list = await guest.get('/api/posts?q=Publish me').expect(200);
    expect(list.body.data[0]).toMatchObject({ id: draft.id, title: 'Publish me', author: { name: authorName } });

    const detail = await guest.get(`/api/posts/${draft.id}`).expect(200);
    expect(detail.body).toMatchObject({ id: draft.id, title: 'Publish me', body: 'The temples open early.' });
    expect(detail.body.comments).toEqual([]);
  });

  it('refuses a sixth tag and a tag longer than 30 characters', async () => {
    const many = ['a', 'b', 'c', 'd', 'e', 'f'];
    const sixth = await author
      .post('/api/posts')
      .send({ title: 'Too many tags', body: 'Body', tags: many })
      .expect(400);
    expect(sixth.body.error).toBe('VALIDATION_FAILED');

    const long = await author
      .post('/api/posts')
      .send({ title: 'Long tag', body: 'Body', tags: ['x'.repeat(31)] })
      .expect(400);
    expect(long.body.error).toBe('VALIDATION_FAILED');
  });

  it('edits and deletes only the author’s own posts', async () => {
    const post = await createPost(author, { title: 'Mine to edit' });

    await reader.patch(`/api/posts/${post.id}`).send({ title: 'Hijacked' }).expect(404);
    await reader.delete(`/api/posts/${post.id}`).expect(404);

    const edited = await author.patch(`/api/posts/${post.id}`).send({ title: 'Edited' }).expect(200);
    expect(edited.body.title).toBe('Edited');

    await author.delete(`/api/posts/${post.id}`).expect(200);
    await author.get(`/api/posts/${post.id}`).expect(404);
  });

  it('lists the caller’s own posts, drafts included, and nobody else’s', async () => {
    const draft = await createPost(author, { title: 'Only mine' });

    const mine = await author.get('/api/posts/mine').expect(200);
    expect(mine.body.data.map((row: { id: string }) => row.id)).toContain(draft.id);
    expect(mine.body.meta).toMatchObject({ page: 1, limit: 10 });

    const readers = await reader.get('/api/posts/mine').expect(200);
    expect(readers.body.data.map((row: { id: string }) => row.id)).not.toContain(draft.id);
  });

  it('requires a session to create a post', async () => {
    const guest = newAgent(harness);
    const response = await guest
      .post('/api/posts')
      .send({ title: 'Nope', body: 'Nope' })
      .expect(401);
    expect(response.body.error).toBe('AUTH_REQUIRED');
  });
});

describe('draft and hidden reads (BLG-03, GEN-10)', () => {
  it('shows a draft to its author and to nobody else', async () => {
    const draft = await createPost(author, { title: 'Private draft' });

    const owner = await author.get(`/api/posts/${draft.id}`).expect(200);
    expect(owner.body).toMatchObject({ id: draft.id, status: 'draft', title: 'Private draft' });

    await reader.get(`/api/posts/${draft.id}`).expect(404);
    await newAgent(harness).get(`/api/posts/${draft.id}`).expect(404);
  });

  it('shows a hidden post and its hidden comments only to each comment author and an admin', async () => {
    const post = await createPost(author, { title: 'Under review', status: 'published' });
    const authorComment = await author
      .post(`/api/posts/${post.id}/comments`)
      .send({ body: 'Author follow-up' })
      .expect(201);
    const readerComment = await reader
      .post(`/api/posts/${post.id}/comments`)
      .send({ body: 'Flagged by a reader' })
      .expect(201);

    await harness.connection
      .collection('posts')
      .updateOne({ _id: new Types.ObjectId(String(post.id)) }, { $set: { isHidden: true } });
    await harness.connection
      .collection('comments')
      .updateMany(
        {
          _id: {
            $in: [
              new Types.ObjectId(String(authorComment.body.id)),
              new Types.ObjectId(String(readerComment.body.id)),
            ],
          },
        },
        { $set: { isHidden: true } },
      );

    await reader.get(`/api/posts/${post.id}`).expect(404);
    await newAgent(harness).get(`/api/posts/${post.id}`).expect(404);

    const authorDetail = await author.get(`/api/posts/${post.id}`).expect(200);
    const authorCommentIds = authorDetail.body.comments.map((row: { id: string }) => row.id);
    expect(authorCommentIds).toContain(String(authorComment.body.id));
    expect(authorCommentIds).not.toContain(String(readerComment.body.id));

    const admin = await createAdmin(harness, `blog-admin-${new Types.ObjectId()}@travel.local`);
    const adminDetail = await admin.get(`/api/posts/${post.id}`).expect(200);
    const adminCommentIds = adminDetail.body.comments.map((row: { id: string }) => row.id);
    expect(adminCommentIds).toContain(String(authorComment.body.id));
    expect(adminCommentIds).toContain(String(readerComment.body.id));
  });
});

describe('comments (BLG-05, BLG-07)', () => {
  let postId: string;

  beforeAll(async () => {
    const post = await createPost(author, { title: 'Comment here', status: 'published' });
    postId = String(post.id);
  });

  it('lists comments chronologically and moves the post counters', async () => {
    const first = await reader
      .post(`/api/posts/${postId}/comments`)
      .send({ body: 'First!' })
      .expect(201);
    const second = await author
      .post(`/api/posts/${postId}/comments`)
      .send({ body: 'Second.' })
      .expect(201);

    const detail = await newAgent(harness).get(`/api/posts/${postId}`).expect(200);
    expect(detail.body.comments.map((comment: { id: string }) => comment.id)).toEqual([
      first.body.id,
      second.body.id,
    ]);
    expect(detail.body).toMatchObject({ commentCount: 2, score: 2 });
  });

  it('refuses an empty body and one longer than 500 characters', async () => {
    await reader.post(`/api/posts/${postId}/comments`).send({ body: '   ' }).expect(400);
    await reader
      .post(`/api/posts/${postId}/comments`)
      .send({ body: 'x'.repeat(501) })
      .expect(400);
  });

  it('edits and deletes only the comment’s author', async () => {
    const comment = await reader
      .post(`/api/posts/${postId}/comments`)
      .send({ body: 'Mine to edit' })
      .expect(201);

    await author.patch(`/api/comments/${comment.body.id}`).send({ body: 'Hijacked' }).expect(404);

    const edited = await reader
      .patch(`/api/comments/${comment.body.id}`)
      .send({ body: 'Edited comment' })
      .expect(200);
    expect(edited.body.body).toBe('Edited comment');

    await author.delete(`/api/comments/${comment.body.id}`).expect(404);
    await reader.delete(`/api/comments/${comment.body.id}`).expect(200);

    const stored = await harness.connection
      .collection('comments')
      .findOne({ _id: new Types.ObjectId(comment.body.id) });
    expect(stored).toBeNull();
  });

  it('cannot comment on a draft', async () => {
    const draft = await createPost(author, { title: 'No comments yet' });
    await reader
      .post(`/api/posts/${draft.id}/comments`)
      .send({ body: 'Hello?' })
      .expect(404);
  });

  it('pages comments ten at a time, oldest first, and inlines the first page (GEN-05)', async () => {
    const post = await createPost(author, { title: 'Many comments', status: 'published' });
    const createdIds: string[] = [];
    for (let index = 0; index < 12; index += 1) {
      const response = await reader
        .post(`/api/posts/${post.id}/comments`)
        .send({ body: `Comment ${index}` })
        .expect(201);
      createdIds.push(response.body.id);
    }

    const first = await newAgent(harness)
      .get(`/api/posts/${post.id}/comments`)
      .expect(200);
    expect(first.body.meta).toEqual({ page: 1, limit: 10, total: 12, totalPages: 2 });
    expect(first.body.data.map((row: { id: string }) => row.id)).toEqual(createdIds.slice(0, 10));
    expect(first.body.data[0].body).toBe('Comment 0');

    const second = await newAgent(harness)
      .get(`/api/posts/${post.id}/comments?page=2`)
      .expect(200);
    expect(second.body.meta).toEqual({ page: 2, limit: 10, total: 12, totalPages: 2 });
    expect(second.body.data.map((row: { id: string }) => row.id)).toEqual(createdIds.slice(10));

    const detail = await newAgent(harness).get(`/api/posts/${post.id}`).expect(200);
    expect(detail.body.comments.map((row: { id: string }) => row.id)).toEqual(
      createdIds.slice(0, 10),
    );
    expect(detail.body.commentsMeta).toEqual({ page: 1, limit: 10, total: 12, totalPages: 2 });
    expect(detail.body.commentCount).toBe(12);
  });

  it('applies the hidden-comment rule to the paged endpoint too (GEN-10)', async () => {
    const post = await createPost(author, { title: 'Moderated comments', status: 'published' });
    const comment = await reader
      .post(`/api/posts/${post.id}/comments`)
      .send({ body: 'Hidden soon' })
      .expect(201);
    await harness.connection
      .collection('comments')
      .updateOne({ _id: new Types.ObjectId(comment.body.id) }, { $set: { isHidden: true } });

    const guestView = await newAgent(harness)
      .get(`/api/posts/${post.id}/comments`)
      .expect(200);
    expect(guestView.body.data).toEqual([]);
    expect(guestView.body.meta.total).toBe(0);

    const authorView = await reader.get(`/api/posts/${post.id}/comments`).expect(200);
    expect(authorView.body.data.map((row: { id: string }) => row.id)).toEqual([
      comment.body.id,
    ]);
  });
});

describe('likes (BLG-06)', () => {
  let postId: string;

  beforeAll(async () => {
    const post = await createPost(author, { title: 'Like me', status: 'published' });
    postId = String(post.id);
  });

  it('accepts one like per user and refuses the second', async () => {
    const like = await reader.post(`/api/posts/${postId}/like`).expect(201);
    expect(like.body).toEqual({ liked: true, likeCount: 1 });

    const second = await reader.post(`/api/posts/${postId}/like`).expect(409);
    expect(second.body.error).toBe('DUPLICATE');

    const stored = await harness.connection
      .collection('posts')
      .findOne({ _id: new Types.ObjectId(postId) });
    expect(stored).toMatchObject({ likeCount: 1, score: 1 });
  });

  it('removes the like and refuses to remove one that is not there', async () => {
    const unlike = await reader.delete(`/api/posts/${postId}/like`).expect(200);
    expect(unlike.body).toEqual({ liked: false, likeCount: 0 });

    const again = await reader.delete(`/api/posts/${postId}/like`).expect(404);
    expect(again.body.error).toBe('NOT_FOUND');
  });

  it('tells each viewer whether they already like the post (BLG-06)', async () => {
    const guest = newAgent(harness);
    const post = await createPost(author, { title: 'Liked state', status: 'published' });

    const before = await guest.get(`/api/posts/${post.id}`).expect(200);
    expect(before.body).toMatchObject({ likedByViewer: false, likeCount: 0 });

    await reader.post(`/api/posts/${post.id}/like`).expect(201);

    const asLiker = await reader.get(`/api/posts/${post.id}`).expect(200);
    expect(asLiker.body).toMatchObject({ likedByViewer: true, likeCount: 1 });

    const asGuest = await guest.get(`/api/posts/${post.id}`).expect(200);
    expect(asGuest.body).toMatchObject({ likedByViewer: false, likeCount: 1 });
  });
});

describe('search, tags and scores (BLG-02, BLG-08, BLG-09)', () => {
  it('orders by score descending and newest first as the tie-breaker', async () => {
    const tag = uniqueTag('order');
    const older = await createPost(author, { title: 'Older high', tags: [tag], status: 'published' });
    const newer = await createPost(author, { title: 'Newer high', tags: [tag], status: 'published' });
    const low = await createPost(author, { title: 'Low score', tags: [tag], status: 'published' });

    const base = new Date('2026-11-19T08:00:00.000Z');
    await harness.connection.collection('posts').updateOne(
      { _id: new Types.ObjectId(String(older.id)) },
      { $set: { score: 5, createdAt: base } },
    );
    await harness.connection.collection('posts').updateOne(
      { _id: new Types.ObjectId(String(newer.id)) },
      { $set: { score: 5, createdAt: new Date(base.getTime() + 60_000) } },
    );
    await harness.connection.collection('posts').updateOne(
      { _id: new Types.ObjectId(String(low.id)) },
      { $set: { score: 1, createdAt: new Date(base.getTime() + 120_000) } },
    );

    const response = await newAgent(harness).get(`/api/posts?tag=${tag}`).expect(200);
    expect(response.body.data.map((row: { id: string }) => row.id)).toEqual([
      newer.id,
      older.id,
      low.id,
    ]);
    expect(response.body.meta).toMatchObject({ total: 3, limit: 10 });
  });

  it('matches the keyword in the title, the tags and the author name', async () => {
    const tag = uniqueTag('search');
    const post = await createPost(author, {
      title: 'Kyoto in the rain',
      tags: [tag],
      status: 'published',
    });

    const guest = newAgent(harness);
    const byTitle = await guest.get('/api/posts?q=rain&tag=' + tag).expect(200);
    expect(byTitle.body.data.map((row: { id: string }) => row.id)).toEqual([post.id]);

    const byTag = await guest.get(`/api/posts?q=${encodeURIComponent(tag)}`).expect(200);
    expect(byTag.body.data.map((row: { id: string }) => row.id)).toEqual([post.id]);

    const byAuthor = await guest.get(`/api/posts?q=${encodeURIComponent(authorName)}&tag=${tag}`).expect(200);
    expect(byAuthor.body.data.map((row: { id: string }) => row.id)).toEqual([post.id]);

    const none = await guest.get('/api/posts?q=zzz-nothing-matches').expect(200);
    expect(none.body.data).toEqual([]);
    expect(none.body.meta.total).toBe(0);
  });

  it('lists tags and the posts carrying one tag', async () => {
    const tag = uniqueTag('list');
    const post = await createPost(author, { title: 'Tagged', tags: [tag], status: 'published' });

    const tags = await newAgent(harness).get('/api/tags').expect(200);
    expect(tags.body.data).toEqual(
      expect.arrayContaining([{ tag, postCount: 1 }]),
    );

    const posts = await newAgent(harness).get(`/api/tags/${tag}/posts`).expect(200);
    expect(posts.body.data.map((row: { id: string }) => row.id)).toEqual([post.id]);
  });

  it('keeps the page size at 10', async () => {
    const tag = uniqueTag('page');
    for (let index = 0; index < 11; index += 1) {
      await createPost(author, { title: `Paged ${index}`, tags: [tag], status: 'published' });
    }

    const first = await newAgent(harness).get(`/api/posts?tag=${tag}`).expect(200);
    expect(first.body.data).toHaveLength(10);
    expect(first.body.meta).toMatchObject({ page: 1, limit: 10, total: 11, totalPages: 2 });

    const second = await newAgent(harness).get(`/api/posts?tag=${tag}&page=2`).expect(200);
    expect(second.body.data).toHaveLength(1);
  });
});

describe('author page and deactivation (BLG-12, ACC-12)', () => {
  it('shows the author’s name, join date and published posts', async () => {
    const page = await newAgent(harness).get(`/api/authors/${authorId}`).expect(200);
    expect(page.body).toMatchObject({
      id: authorId,
      name: authorName,
      publicItineraries: { data: [], meta: { total: 0 } },
    });
    expect(page.body.joinedAt).toEqual(expect.any(String));
    expect(page.body.posts.data.every((row: { status: string }) => row.status === 'published')).toBe(true);
  });

  it('answers NOT_FOUND for an unknown author', async () => {
    const response = await newAgent(harness).get(`/api/authors/${new Types.ObjectId()}`).expect(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });

  it('hides a deactivated author’s posts from lists and detail', async () => {
    const ghost = await registerUser(harness, { name: 'Ghost Writer' });
    const post = await createPost(ghost.agent, { title: 'Vanishing', status: 'published' });

    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(ghost.id) }, { $set: { status: 'deactivated' } });

    const guest = newAgent(harness);
    const list = await guest.get('/api/posts?q=Vanishing').expect(200);
    expect(list.body.data).toEqual([]);

    await guest.get(`/api/posts/${post.id}`).expect(404);
  });

  it('renders a deactivated commenter as Deleted user', async () => {
    const post = await createPost(author, { title: 'Comments survive', status: 'published' });
    const commenter = await registerUser(harness, { name: 'Soon Gone' });
    await commenter.agent.post(`/api/posts/${post.id}/comments`).send({ body: 'Still here' }).expect(201);

    await harness.connection
      .collection('users')
      .updateOne({ _id: new Types.ObjectId(commenter.id) }, { $set: { status: 'deactivated' } });

    const detail = await newAgent(harness).get(`/api/posts/${post.id}`).expect(200);
    expect(detail.body.comments[0]).toMatchObject({ body: 'Still here', author: { name: 'Deleted user' } });
    expect(detail.body.comments[0].author).not.toHaveProperty('id');
  });
});

describe('public itineraries on the author page (BLG-12)', () => {
  it('lists only public, visible itineraries, newest first, ten per page', async () => {
    const base = Date.parse('2026-11-20T08:00:00.000Z');
    const rows = Array.from({ length: 15 }, (_, index) => ({
      _id: new Types.ObjectId(),
      userId: index === 14 ? new Types.ObjectId() : new Types.ObjectId(authorId),
      title: `Trip ${index}`,
      countries: ['JP'],
      startDate: '2026-12-01',
      visibility: index === 13 ? 'private' : 'public',
      isHidden: index === 12,
      createdAt: new Date(base + index * 60_000),
      updatedAt: new Date(base + index * 60_000),
    }));
    await harness.connection.collection('itineraries').insertMany(rows);

    const first = await newAgent(harness).get(`/api/authors/${authorId}`).expect(200);
    expect(first.body.publicItineraries.meta).toMatchObject({
      page: 1,
      limit: 10,
      total: 12,
      totalPages: 2,
    });
    expect(first.body.publicItineraries.data.map((row: { title: string }) => row.title)).toEqual([
      ...Array.from({ length: 10 }, (_, index) => `Trip ${11 - index}`),
    ]);
    expect(first.body.publicItineraries.data[0]).toMatchObject({
      id: String(rows[11]._id),
      title: 'Trip 11',
      countries: ['JP'],
      startDate: '2026-12-01',
    });

    const second = await newAgent(harness).get(`/api/authors/${authorId}?page=2`).expect(200);
    expect(second.body.publicItineraries.data.map((row: { title: string }) => row.title)).toEqual([
      'Trip 1',
      'Trip 0',
    ]);
  });
});

describe('post images (BLG-10, GEN-08)', () => {
  let postId: string;

  beforeAll(async () => {
    const post = await createPost(author, { title: 'Pictures', status: 'published' });
    postId = String(post.id);
  });

  it('stores a JPEG/PNG by its magic bytes and lists it on the post', async () => {
    const upload = await author
      .post(`/api/posts/${postId}/images`)
      .attach('file', PNG, { filename: 'kyoto.png', contentType: 'image/png' })
      .expect(201);

    expect(upload.body).toMatchObject({ mime: 'image/png', sizeBytes: PNG.length });
    // P2's MediaService serves an absolute /uploads URL under the post owner.
    expect(upload.body.url).toMatch(
      new RegExp(`^http://localhost:3000/uploads/post/${postId}/[^/]+\\.png$`),
    );
    expect(upload.body.images).toEqual([upload.body.url]);

    const detail = await newAgent(harness).get(`/api/posts/${postId}`).expect(200);
    expect(detail.body.images).toEqual([upload.body.url]);
  });

  it('rejects a file whose bytes are not an image', async () => {
    const response = await author
      .post(`/api/posts/${postId}/images`)
      .attach('file', Buffer.from('not an image'), { filename: 'fake.png', contentType: 'image/png' })
      .expect(400);
    expect(response.body.error).toBe('UPLOAD_REJECTED');
  });

  it('stops at five images per post', async () => {
    for (let index = 0; index < 4; index += 1) {
      await author
        .post(`/api/posts/${postId}/images`)
        .attach('file', PNG, { filename: `extra-${index}.png`, contentType: 'image/png' })
        .expect(201);
    }

    const sixth = await author
      .post(`/api/posts/${postId}/images`)
      .attach('file', PNG, { filename: 'sixth.png', contentType: 'image/png' })
      .expect(400);
    expect(sixth.body.error).toBe('UPLOAD_REJECTED');
  });

  it('removes an image by its URL and by its returned imageId basename', async () => {
    const detail = await newAgent(harness).get(`/api/posts/${postId}`).expect(200);
    const [first] = detail.body.images as string[];

    const removed = await author
      .delete(`/api/posts/${postId}/images/${encodeURIComponent(first)}`)
      .expect(200);
    expect(removed.body.images).toHaveLength(4);
    expect(removed.body.images).not.toContain(first);

    const added = await author
      .post(`/api/posts/${postId}/images`)
      .attach('file', PNG, { filename: 'by-id.png', contentType: 'image/png' })
      .expect(201);
    expect(added.body.imageId).toEqual(expect.any(String));

    const removedByBasename = await author
      .delete(`/api/posts/${postId}/images/${encodeURIComponent(added.body.imageId as string)}`)
      .expect(200);
    expect(removedByBasename.body.images).toHaveLength(4);
    expect(removedByBasename.body.images).not.toContain(added.body.url);
  });

  it('hides moderated comments from the post author and guests while keeping visibility for comment author and admins (GEN-10)', async () => {
    const admin = await createAdmin(harness);
    const post = await createPost(author, { title: 'Hidden comment post', status: 'published' });
    const comment = await reader
      .post(`/api/posts/${post.id as string}/comments`)
      .send({ body: 'Moderated comment' })
      .expect(201);

    await admin
      .patch(`/api/admin/content/comment/${comment.body.id as string}/hide`)
      .send({ hidden: true })
      .expect(200);

    const guestView = await newAgent(harness).get(`/api/posts/${post.id as string}`).expect(200);
    expect(guestView.body.comments).toEqual([]);

    const authorView = await author.get(`/api/posts/${post.id as string}`).expect(200);
    expect(authorView.body.comments).toEqual([]);

    const readerView = await reader.get(`/api/posts/${post.id as string}`).expect(200);
    expect(readerView.body.comments).toHaveLength(1);
    expect(readerView.body.comments[0].id).toBe(comment.body.id);

    const adminView = await admin.get(`/api/posts/${post.id as string}`).expect(200);
    expect(adminView.body.comments).toHaveLength(1);
  });

  it('refuses an image on someone else’s post', async () => {
    await reader
      .post(`/api/posts/${postId}/images`)
      .attach('file', PNG, { filename: 'not-mine.png', contentType: 'image/png' })
      .expect(404);
  });
});

describe('rich HTML post bodies (BLG-01, BLG-02)', () => {
  const TIPTAP_HTML = [
    '<h2>Kyoto at dawn</h2>',
    '<p>The temples open <strong>early</strong> and the light is <em>worth it</em>.</p>',
    '<ul><li>Fushimi Inari</li><li>Kiyomizu-dera</li></ul>',
    '<blockquote>Go before seven.</blockquote>',
    '<p><a href="https://example.com/kyoto" title="Guide" target="_blank" onclick="evil()">Guide</a></p>',
    '<hr />',
  ].join('');

  const XSS_PAYLOAD = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<iframe src="https://evil.test"></iframe>',
    '<svg onload=alert(1)></svg>',
    '<p><a href="javascript:alert(1)">bad link</a></p>',
  ].join('');

  const CLEAN_EXCERPT =
    'Kyoto at dawn The temples open early and the light is worth it. Fushimi Inari Kiyomizu-dera Go before seven. Guide bad link';

  it('sanitizes rich HTML on create and serves clean excerpts from list and detail reads', async () => {
    const tag = uniqueTag('rich');
    const created = await author
      .post('/api/posts')
      .send({
        title: 'Rich Kyoto guide',
        body: `${TIPTAP_HTML}${XSS_PAYLOAD}`,
        tags: [tag],
        status: 'published',
      })
      .expect(201);

    const body = created.body.body as string;
    expect(body).toContain('<h2>Kyoto at dawn</h2>');
    expect(body).toContain('<p>The temples open <strong>early</strong> and the light is <em>worth it</em>.</p>');
    expect(body).toContain('<ul><li>Fushimi Inari</li><li>Kiyomizu-dera</li></ul>');
    expect(body).toContain('<blockquote>Go before seven.</blockquote>');
    expect(body).toContain(
      '<a href="https://example.com/kyoto" title="Guide" target="_blank" rel="noopener noreferrer">Guide</a>',
    );
    expect(body).toMatch(/<hr\s*\/?>/);

    expect(body).not.toMatch(/<script/i);
    expect(body).not.toContain('alert(1)');
    expect(body).not.toContain('onerror');
    expect(body).not.toContain('onclick');
    expect(body).not.toContain('onload');
    expect(body).not.toContain('<iframe');
    expect(body).not.toContain('<svg');
    expect(body).not.toContain('javascript:');
    expect(body).not.toContain('evil.test');

    expect(created.body.excerpt).toBe(CLEAN_EXCERPT);

    const stored = await harness.connection
      .collection('posts')
      .findOne({ _id: new Types.ObjectId(String(created.body.id)) });
    expect(stored?.body).toBe(body);

    const list = await newAgent(harness).get(`/api/posts?tag=${tag}`).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ id: created.body.id, excerpt: CLEAN_EXCERPT });
    expect(list.body.data[0]).not.toHaveProperty('body');
    expect(list.body.data[0].excerpt).not.toMatch(/[<>]/);

    const detail = await newAgent(harness).get(`/api/posts/${created.body.id as string}`).expect(200);
    expect(detail.body.body).toBe(body);
    expect(detail.body.excerpt).toBe(CLEAN_EXCERPT);
  });

  it('sanitizes rich HTML on update and keeps the plain-text excerpt in sync', async () => {
    const draft = await createPost(author, { title: 'Draft to enrich' });
    const updated = await author
      .patch(`/api/posts/${draft.id as string}`)
      .send({
        body: '<h3>Updated</h3><p>Safe <em>text</em></p><script>alert(1)</script><img src=x onerror=alert(1)>',
      })
      .expect(200);

    expect(updated.body.body).toBe('<h3>Updated</h3><p>Safe <em>text</em></p>');
    expect(updated.body.excerpt).toBe('Updated Safe text');

    const stored = await harness.connection
      .collection('posts')
      .findOne({ _id: new Types.ObjectId(String(draft.id)) });
    expect(stored?.body).toBe('<h3>Updated</h3><p>Safe <em>text</em></p>');
  });

  it('rejects a body with no visible text after sanitization on create and update', async () => {
    const rejectedCreate = await author
      .post('/api/posts')
      .send({ title: 'Script only', body: '<script>alert(1)</script>' })
      .expect(400);
    expect(rejectedCreate.body.error).toBe('VALIDATION_FAILED');
    expect(rejectedCreate.body.details).toEqual(
      expect.arrayContaining([{ field: 'body', issue: 'must contain visible text' }]),
    );

    const draft = await createPost(author, { title: 'Keep my body' });
    const rejectedUpdate = await author
      .patch(`/api/posts/${draft.id as string}`)
      .send({ body: '<img src=x onerror=alert(1)>' })
      .expect(400);
    expect(rejectedUpdate.body.error).toBe('VALIDATION_FAILED');
    expect(rejectedUpdate.body.details).toEqual(
      expect.arrayContaining([{ field: 'body', issue: 'must contain visible text' }]),
    );

    const detail = await author.get(`/api/posts/${draft.id as string}`).expect(200);
    expect(detail.body.body).toBe('The temples open early.');
    expect(detail.body.excerpt).toBe('The temples open early.');
  });

  it('keeps plain-text posts untouched, including & and quotes', async () => {
    const tag = uniqueTag('plain');
    const text = 'Tom & Jerry\'s café "quoted"';
    const post = await createPost(author, {
      title: 'Plain text café',
      body: text,
      tags: [tag],
      status: 'published',
    });

    expect(post.body).toBe(text);
    expect(post.excerpt).toBe(text);

    const stored = await harness.connection
      .collection('posts')
      .findOne({ _id: new Types.ObjectId(String(post.id)) });
    expect(stored?.body).toBe(text);

    const list = await newAgent(harness).get(`/api/posts?tag=${tag}`).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({ id: post.id, excerpt: text });

    const detail = await newAgent(harness).get(`/api/posts/${post.id as string}`).expect(200);
    expect(detail.body).toMatchObject({ body: text, excerpt: text });

    const updated = await author
      .patch(`/api/posts/${post.id as string}`)
      .send({ body: 'Edited & exported' })
      .expect(200);
    expect(updated.body.body).toBe('Edited & exported');
    expect(updated.body.excerpt).toBe('Edited & exported');
  });
});

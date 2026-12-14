import {
  Controller,
  Delete,
  INestApplication,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Types } from 'mongoose';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';

import { configureApp } from '../../src/app.setup';
import { Public } from '../../src/common/auth/auth.decorators';
import { MediaUpload } from '../../src/modules/media/media-upload.interceptor';
import { MediaService, StoredMedia } from '../../src/modules/media/media.service';
import { MediaOwnerType, UploadedMediaFile } from '../../src/modules/media/media.types';

/**
 * P3/P5/P7/P8 will host the five upload/delete routes. This test-only controller gives
 * them a home during P2 without exposing any test controller in the production AppModule.
 */
@Public()
@Controller('test-media')
class TestMediaController {
  constructor(private readonly media: MediaService) {}

  @Post(':ownerType/:ownerId')
  @UseInterceptors(MediaUpload())
  store(
    @UploadedFile() file: UploadedMediaFile,
    @Param('ownerType') ownerType: string,
    @Param('ownerId') ownerId: string,
  ): Promise<StoredMedia> {
    return this.media.store(file, ownerType as MediaOwnerType, ownerId);
  }

  @Delete(':ownerType/:ownerId/:imageId')
  remove(
    @Param('ownerType') ownerType: string,
    @Param('ownerId') ownerId: string,
    @Param('imageId') imageId: string,
  ): Promise<void> {
    return this.media.remove(ownerType as MediaOwnerType, ownerId, imageId);
  }
}

interface TestHarness {
  app: INestApplication;
  connection: Connection;
  close(): Promise<void>;
}

describe('Media (P2: GEN-08)', () => {
  let harness: TestHarness;
  let memoryServer: MongoMemoryReplSet | undefined;
  let media: MediaService;
  const uploadRoot = resolve(process.cwd(), process.env.UPLOAD_DIR?.trim() || './uploads');
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xe1, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  beforeAll(async () => {
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    process.env.MONGODB_URI = memoryServer.getUri();
    // Imported after the URI is fixed: ConfigModule captures the environment when
    // AppModule is first loaded (the same rule the shared harness follows).
    const { AppModule } = await import('../../src/app.module');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestMediaController],
    }).compile();
    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    const connection = app.get<Connection>(getConnectionToken());
    media = app.get(MediaService);
    harness = {
      app,
      connection,
      async close() {
        await app.close();
        await memoryServer?.stop();
      },
    };
  });

  afterAll(async () => {
    await harness?.close();
    if (existsSync(uploadRoot)) rmSync(uploadRoot, { recursive: true, force: true });
  });

  beforeEach(async () => {
    const collections = await harness.connection.db?.collections();
    for (const collection of collections ?? []) {
      if (!collection.collectionName.startsWith('system.')) await collection.deleteMany({});
    }
  });

  function upload(ownerType: string, ownerId: string, buffer: Buffer, mime = 'image/jpeg') {
    return request(harness.app.getHttpServer())
      .post(`/api/test-media/${ownerType}/${ownerId}`)
      .attach('file', buffer, { filename: 'image.bin', contentType: mime });
  }

  it('stores a JPEG and a PNG and serves the row by URL', async () => {
    const ownerId = new Types.ObjectId().toString();
    const jpegRes = await upload('hotel', ownerId, jpeg, 'application/octet-stream').expect(201);
    const pngRes = await upload('hotel', ownerId, png, 'image/png').expect(201);
    expect(jpegRes.body.mime).toBe('image/jpeg');
    expect(pngRes.body.mime).toBe('image/png');
    expect(jpegRes.body.url).toContain(`/uploads/hotel/${ownerId}/`);
    expect(
      existsSync(resolve(uploadRoot, 'hotel', ownerId, jpegRes.body.url.split('/').pop() as string)),
    ).toBe(true);
    expect(await media.urlsFor('hotel', ownerId)).toEqual([jpegRes.body.url, pngRes.body.url]);
  });

  it('returns 400 UPLOAD_REJECTED for a wrong magic byte and for a file over 5 MB', async () => {
    const ownerId = new Types.ObjectId().toString();
    const wrong = await upload('post', ownerId, Buffer.from('GIF89a'), 'image/gif');
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toBe('UPLOAD_REJECTED');

    const tooLarge = await upload('post', ownerId, Buffer.alloc(5 * 1024 * 1024 + 1, 0xff));
    expect(tooLarge.status).toBe(400);
    expect(tooLarge.body.error).toBe('UPLOAD_REJECTED');
  });

  it('enforces one airline logo and five images per post', async () => {
    const airlineId = new Types.ObjectId().toString();
    await upload('airline', airlineId, jpeg).expect(201);
    const secondLogo = await upload('airline', airlineId, jpeg);
    expect(secondLogo.status).toBe(400);
    expect(secondLogo.body.error).toBe('UPLOAD_REJECTED');

    const postId = new Types.ObjectId().toString();
    for (let i = 0; i < 5; i += 1) await upload('post', postId, jpeg).expect(201);
    const sixth = await upload('post', postId, jpeg);
    expect(sixth.status).toBe(400);
    expect(sixth.body.details[0].limit).toBe(5);
  });

  it('delete removes the row and the stored file', async () => {
    const ownerId = new Types.ObjectId().toString();
    const stored = (await upload('hotel', ownerId, jpeg).expect(201)).body as StoredMedia;
    const file = resolve(uploadRoot, 'hotel', ownerId, stored.url.split('/').pop() as string);
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file).subarray(0, 3)).toEqual(jpeg.subarray(0, 3));

    await request(harness.app.getHttpServer())
      .delete(`/api/test-media/hotel/${ownerId}/${stored._id}`)
      .expect(200);
    expect(existsSync(file)).toBe(false);
    expect(await media.urlsFor('hotel', ownerId)).toEqual([]);
  });

  it('falls back to MongoDB media_blobs when the local disk file is missing and removes it on delete', async () => {
    const ownerId = new Types.ObjectId().toString();
    const stored = (await upload('hotel', ownerId, jpeg).expect(201)).body as StoredMedia;
    const file = resolve(uploadRoot, 'hotel', ownerId, stored.url.split('/').pop() as string);
    rmSync(file, { force: true });
    expect(existsSync(file)).toBe(false);

    const uploadPath = new URL(stored.url).pathname;
    const served = await request(harness.app.getHttpServer()).get(uploadPath).expect(200);
    expect(served.headers['content-type']).toContain('image/jpeg');
    expect(Buffer.from(served.body)).toEqual(jpeg);

    await request(harness.app.getHttpServer())
      .delete(`/api/test-media/hotel/${ownerId}/${stored._id}`)
      .expect(200);
    await request(harness.app.getHttpServer()).get(uploadPath).expect(404);
  });
});

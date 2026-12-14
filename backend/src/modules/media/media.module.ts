import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { MediaBlob, MediaBlobSchema } from './schemas/media-blob.schema';
import { MediaService } from './media.service';
import { Media, MediaSchema } from './schemas/media.schema';

/**
 * Media (P2, GEN-08). Global so P3/P5/P7/P8 inject MediaService without an import.
 * No controller is registered here: the five upload/delete routes are subresources of
 * those lanes' controllers. MediaUpload and MediaService are the whole public surface.
 */
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Media.name, schema: MediaSchema },
      { name: MediaBlob.name, schema: MediaBlobSchema },
    ]),
  ],
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}

/** The one upload interceptor every owning lane reuses. */
export { MediaUpload } from './media-upload.interceptor';

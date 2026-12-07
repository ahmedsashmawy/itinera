import { Injectable } from '@nestjs/common';

import { MediaService } from '../../media/media.service';
import { MediaPort, StoredMedia, UploadedFileLike } from '../ports/media.port';

/**
 * BLG-10/GEN-08: the one binding from the blog's image route to P2's shared
 * media service. The 5 MB limit, the magic-byte check and the five-per-post cap
 * live there, so every lane answers UPLOAD_REJECTED identically.
 */
@Injectable()
export class SharedMediaAdapter implements MediaPort {
  constructor(private readonly media: MediaService) {}

  async store(postId: string, file: UploadedFileLike): Promise<StoredMedia> {
    const stored = await this.media.store(file, 'post', postId);
    return { id: stored._id, url: stored.url, mime: stored.mime, sizeBytes: stored.sizeBytes };
  }

  async remove(postId: string, url: string): Promise<void> {
    await this.media.removeByUrl('post', postId, url);
  }

  async resolveUrl(postId: string, imageId: string): Promise<string | null> {
    return this.media.urlById('post', postId, imageId);
  }
}

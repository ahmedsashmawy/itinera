import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join, resolve } from 'path';
import { AppError } from '../../../common/errors/app-error';
import { MAX_IMAGES } from '../../../database/schemas/post.schema';
import { MediaPort, StoredMedia, UploadedFileLike } from '../ports/media.port';

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Local stand-in for P2's media service (GEN-08). It enforces the shared rules
 * itself: JPEG or PNG by magic bytes, five megabytes, at most five per post.
 * P2 replaces the MEDIA binding with the shared service when it merges.
 */
@Injectable()
export class LocalMediaAdapter implements MediaPort {
  constructor(private readonly config: ConfigService) {}

  async store(file: UploadedFileLike, existing: number): Promise<StoredMedia> {
    if (existing >= MAX_IMAGES) {
      throw new AppError('UPLOAD_REJECTED', `A post may hold at most ${MAX_IMAGES} images.`, [
        { field: 'images', issue: `already holds ${existing}` },
      ]);
    }

    const mime = sniff(file.buffer);
    if (!mime) {
      throw new AppError('UPLOAD_REJECTED', 'Only JPEG and PNG images are accepted.', [
        { field: 'file', issue: 'the bytes are neither JPEG nor PNG' },
      ]);
    }

    const maxBytes = this.maxUploadMb() * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new AppError('UPLOAD_REJECTED', `The image must be at most ${this.maxUploadMb()} MB.`, [
        { field: 'file', issue: `sizeBytes must be <= ${maxBytes}` },
      ]);
    }

    const extension = mime === 'image/png' ? 'png' : 'jpg';
    const name = `${randomBytes(16).toString('hex')}.${extension}`;
    const directory = this.uploadDirectory();
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, name), file.buffer);

    return { url: `/uploads/${name}`, mime, sizeBytes: file.size };
  }

  private uploadDirectory(): string {
    return resolve(process.cwd(), this.config.get<string>('UPLOAD_DIR') ?? './uploads');
  }

  private maxUploadMb(): number {
    return this.config.get<number>('MAX_UPLOAD_MB') ?? 5;
  }
}

function sniff(buffer: Buffer | undefined): 'image/jpeg' | 'image/png' | null {
  if (!buffer || buffer.length < 4) return null;
  if (buffer.subarray(0, 3).equals(JPEG)) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG)) return 'image/png';
  return null;
}

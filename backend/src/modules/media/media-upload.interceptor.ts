import { FileInterceptor } from '@nestjs/platform-express';

import { MAX_UPLOAD_BUFFER_BYTES } from './media.types';

/**
 * The one multer configuration (GEN-08): field `file`, one file, memory storage because
 * MediaService writes the bytes itself after the magic-byte check. The size here is a
 * memory guard; the 5 MB contract limit and the 400 UPLOAD_REJECTED envelope are in
 * MediaService so every lane answers identically.
 */
export const MediaUpload = () =>
  FileInterceptor('file', {
    limits: { fileSize: MAX_UPLOAD_BUFFER_BYTES, files: 1 },
  });

/**
 * BLG-10 + GEN-08: the media half is P2's service. This seam exists so the
 * post image route can be registered in P7's controller without importing
 * P2's module, and so today's local stand-in can be replaced by one binding.
 */
export const MEDIA = Symbol('MEDIA');

/** The multipart file shape the handler passes on; no Express types needed. */
export interface UploadedFileLike {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
  size: number;
}

export interface StoredMedia {
  url: string;
  mime: string;
  sizeBytes: number;
}

export interface MediaPort {
  /**
   * Validates and stores one image for a post that already holds `existing`
   * images. The count cap applies before the bytes are written.
   */
  store(file: UploadedFileLike, existing: number): Promise<StoredMedia>;
}

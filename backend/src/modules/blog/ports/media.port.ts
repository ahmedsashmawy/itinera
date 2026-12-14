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
  id?: string;
  url: string;
  mime: string;
  sizeBytes: number;
}

export interface MediaPort {
  /**
   * Validates and stores one image for `postId`; the per-post count cap and
   * the 5 MB/type rules belong to P2's service, not the caller.
   */
  store(postId: string, file: UploadedFileLike): Promise<StoredMedia>;

  /** Removes the stored file behind `url`, if this post owns one; absent is a no-op. */
  remove(postId: string, url: string): Promise<void>;

  /** Resolves a stored media document id for `postId` into its public URL. */
  resolveUrl?(postId: string, imageId: string): Promise<string | null>;
}

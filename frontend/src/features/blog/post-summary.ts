import { normalizeUploadPath } from '@/lib/format/media';

/** Alias kept for blog callers; the logic lives in `@/lib/format/media`. */
export const normalizeUpload = normalizeUploadPath;

export interface PostSummary {
  id: string;
  title: string;
  excerpt: string;
  tags: string[];
  images: string[];
  likeCount: number;
  commentCount: number;
  author: { id?: string; name: string };
  createdAt: string;
}


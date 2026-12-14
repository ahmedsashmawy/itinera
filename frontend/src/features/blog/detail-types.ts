import type { PagedResponse, PageMeta } from '@/lib/api/types';
import type { PostSummary } from './post-summary';

export interface PostComment {
  id: string;
  author: { id?: string; name: string };
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface PostDetail extends PostSummary {
  body: string;
  updatedAt: string;
  /** GEN-05/BLG-05: the first page (10 oldest) of the post's visible comments. */
  comments: PostComment[];
  /** GEN-05: page meta for `comments`; later pages come from `GET /posts/:id/comments`. */
  commentsMeta: PageMeta;
  /** BLG-06: whether the viewer already likes this post (false for guests). */
  likedByViewer: boolean;
}

export interface PublicPostResponse extends PostDetail {
  itineraryId: string | null;
}

export interface PublicItinerary {
  id: string;
  title: string;
  countries: string[];
  startDate: string;
}

export interface AuthorShowcase {
  id: string;
  name: string;
  joinedAt: string;
  posts: PagedResponse<PostSummary>;
  publicItineraries: PagedResponse<PublicItinerary>;
}

import type { Metadata } from 'next';
import { PostComposer } from '@/features/blog/post-composer';
import { requireBlogAuthor } from '@/features/blog/author-session';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse } from '@/lib/api/types';

export const metadata: Metadata = { title: 'Write a post', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function NewPostPage() {
  const [, tags] = await Promise.all([
    requireBlogAuthor('/blog/new'),
    serverApiFetch<PagedResponse<{ tag: string; postCount: number }>>('/api/tags?page=1'),
  ]);
  return <PostComposer tagSuggestions={(tags.data?.data ?? []).map((row) => row.tag)} />;
}

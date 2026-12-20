import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireBlogAuthor } from '@/features/blog/author-session';
import type { EditablePost } from '@/features/blog/authoring-types';
import { PostComposer } from '@/features/blog/post-composer';
import { serverApiFetch } from '@/lib/api/server';
import type { PagedResponse } from '@/lib/api/types';

export const metadata: Metadata = { title: 'Edit post', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function EditPostPage({ params }: PageProps<'/blog/[id]/edit'>) {
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/i.test(id)) notFound();
  const [owner, response, tags] = await Promise.all([
    requireBlogAuthor(`/blog/${id}/edit`),
    serverApiFetch<EditablePost>(`/api/posts/${id}`),
    serverApiFetch<PagedResponse<{ tag: string; postCount: number }>>('/api/tags?page=1'),
  ]);
  if (response.status === 404 || response.status === 403) notFound();
  if (!response.ok || !response.data) throw new Error('Could not load your post.');
  if (response.data.author.id !== owner.id) notFound();
  const { title, body, tags: postTags, images, status, itineraryId } = response.data;
  return (
    <PostComposer
      key={response.data.id}
      post={{ id: response.data.id, title, body, tags: postTags, images, status, itineraryId }}
      tagSuggestions={(tags.data?.data ?? []).map((row) => row.tag)}
    />
  );
}

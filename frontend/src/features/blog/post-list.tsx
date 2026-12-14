import Image from 'next/image';
import Link from 'next/link';
import { BookOpen as BookOpenIcon, MessageCircle as ChatCircleIcon, Heart as HeartIcon } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { StaggerItem, StaggerList } from '@/components/shared/motion-primitives';
import { formatInTimeZone } from '@/lib/format/dates';
import { normalizeUpload, type PostSummary } from './post-summary';

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PostList({ posts }: { posts: PostSummary[] }) {
  return (
    <StaggerList className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => {
        const photo = post.images.map(normalizeUpload).find(Boolean);
        const href = `/blog/${encodeURIComponent(post.id)}`;
        const [tag] = post.tags;
        const linkedAuthor = post.author.id && post.author.name !== 'Deleted user';
        return (
          <StaggerItem key={post.id} className="min-w-0">
            <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 [transition-timing-function:var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:hover:border-input [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[var(--shadow-lift)]">
              <div className="relative aspect-[3/2] w-full overflow-hidden bg-surface-subtle">
                {photo ? (
                  <Image
                    src={photo}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                    className="object-cover transition-transform duration-500 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-primary" aria-hidden="true">
                    <BookOpenIcon className="size-10 opacity-70" />
                  </div>
                )}
                {tag && (
                  <Link
                    href={`/tags/${encodeURIComponent(tag)}`}
                    className="absolute left-3 top-3 z-10 inline-flex min-h-6 max-w-[calc(100%-1.5rem)] items-center rounded-full border border-border bg-card/95 px-2.5 py-1 text-xs font-medium text-primary backdrop-blur transition-colors before:absolute before:-inset-2.5 before:content-[''] hover:bg-surface-subtle"
                  >
                    <span className="truncate">#{tag}</span>
                  </Link>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
                <h3 className="max-w-full wrap-anywhere font-display text-xl leading-tight tracking-tight">
                  <Link
                    href={href}
                    className="text-foreground underline-offset-4 after:absolute after:inset-0 group-hover:text-primary group-hover:underline"
                  >
                    {post.title}
                  </Link>
                </h3>
                {post.excerpt && (
                  <p className="line-clamp-2 max-w-full wrap-anywhere text-sm leading-relaxed text-muted-foreground">
                    {post.excerpt}
                  </p>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar aria-hidden="true" className="size-6">
                      <AvatarFallback className="text-xs">
                        {initialsOf(post.author.name)}
                      </AvatarFallback>
                    </Avatar>
                    {linkedAuthor ? (
                      <Link
                        href={`/authors/${encodeURIComponent(post.author.id!)}`}
                        className="relative z-10 inline-flex min-h-6 min-w-0 items-center truncate font-medium text-primary hover:underline"
                      >
                        {post.author.name}
                      </Link>
                    ) : (
                      <span className="min-w-0 truncate">{post.author.name}</span>
                    )}
                  </span>
                  <time dateTime={post.createdAt}>{formatInTimeZone(post.createdAt, 'UTC', 'date')}</time>
                  <span className="flex items-center gap-1">
                    <HeartIcon aria-hidden="true" className="size-3.5" />
                    {post.likeCount}
                    <span className="sr-only">{post.likeCount === 1 ? 'like' : 'likes'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <ChatCircleIcon aria-hidden="true" className="size-3.5" />
                    {post.commentCount}
                    <span className="sr-only">{post.commentCount === 1 ? 'comment' : 'comments'}</span>
                  </span>
                </div>
              </div>
            </article>
          </StaggerItem>
        );
      })}
    </StaggerList>
  );
}

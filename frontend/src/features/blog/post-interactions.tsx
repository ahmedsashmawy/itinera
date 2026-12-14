"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { HeartIcon } from "@/components/icons/heart-icon";
import { useIconTrigger } from "@/components/icons/use-icon-trigger";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { Button } from "@/components/ui/button";
import { ReportContentButton } from "@/features/reports/report-content-button";
import { apiFetch } from "@/lib/api/client";
import { ApiRequestError, type PagedResponse } from "@/lib/api/types";
import { useAuth } from "@/lib/auth/auth-context";
import { formatInTimeZone } from "@/lib/format/dates";
import { cn } from "@/lib/utils";
import { CommentForm } from "./comment-form";
import { deletePublishedComment, deletePublishedPost } from "./public-deletion-actions";
import type { PostComment, PostDetail } from "./detail-types";

type Removal = { type: "post" | "comment"; id: string };

export function PostInteractions({ post }: { post: PostDetail }) {
  const { user } = useAuth();
  // Viewer-specific comments and like state must reset when an account changes.
  return (
    <InteractionPanel key={`${post.id}-${user?.id ?? "guest"}`} post={post} />
  );
}

function InteractionPanel({ post }: { post: PostDetail }) {
  const { user, isLoading, redirectToLogin } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const router = useRouter();
  const cache = useQueryClient();
  const key = ["blog-interactions", post.id, user?.id ?? null] as const;
  const commentsKey = ["blog-comments", post.id, user?.id ?? null] as const;
  const postPath = `/blog/${encodeURIComponent(post.id)}`;
  const apiPath = `/api/posts/${encodeURIComponent(post.id)}`;
  // BLG-06: null until the viewer toggles; until then the cookie-aware detail says.
  const [likedOverride, setLiked] = useState<boolean | null>(null);
  const [commentPage, setCommentPage] = useState(1);
  const [editing, setEditing] = useState<string | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [notice, setNotice] = useState("");
  const detail = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      apiFetch<PostDetail>(apiPath, { signal, cache: "no-store" }),
    initialData: post,
    initialDataUpdatedAt: 0,
    enabled: !isLoading,
    retry: false,
  });
  const data = detail.data;
  const liked = likedOverride ?? data.likedByViewer ?? null;

  const { ref, start, triggerProps } = useIconTrigger();
  const wasLiked = useRef(liked);
  useEffect(() => {
    if (!wasLiked.current && liked) {
      start();
    }
    wasLiked.current = liked;
  }, [liked, start]);

  // GEN-05/BLG-05: page 1 is inlined in the detail; later pages load on demand.
  const commentPages = useQuery({
    queryKey: [...commentsKey, commentPage],
    queryFn: ({ signal }) =>
      apiFetch<PagedResponse<PostComment>>(
        `${apiPath}/comments?page=${commentPage}`,
        { signal, cache: "no-store" },
      ),
    enabled: commentPage > 1,
    retry: false,
  });
  const comments =
    commentPage === 1 ? data.comments : (commentPages.data?.data ?? []);
  // The visible comment total is a constant across pages; only the page moves.
  const commentsMeta = { ...data.commentsMeta, page: commentPage };
  const owner = Boolean(user && user.id === data.author.id);
  const shareUrl =
    typeof window === "undefined"
      ? postPath
      : new URL(postPath, window.location.origin).href;

  function handleError(error: Error) {
    if (error instanceof ApiRequestError && error.status === 401)
      redirectToLogin();
    else setNotice(error.message || "Something went wrong. Please try again.");
  }

  const like = useMutation({
    mutationFn: async (remove: boolean) => {
      try {
        return await apiFetch<{ liked: boolean; likeCount: number }>(
          `${apiPath}/like`,
          { method: remove ? "DELETE" : "POST" },
        );
      } catch (error) {
        if (
          error instanceof ApiRequestError &&
          ((!remove && error.status === 409 && error.code === "DUPLICATE") ||
            (remove && error.status === 404 && error.code === "NOT_FOUND"))
        ) {
          // The public post doesn't expose the viewer's like. Re-read the authoritative count.
          const current = await apiFetch<PostDetail>(apiPath, {
            cache: "no-store",
          });
          return { liked: !remove, likeCount: current.likeCount };
        }
        throw error;
      }
    },
    onSuccess: async (result) => {
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData<PostDetail>(
        key,
        (previous) => previous && { ...previous, likeCount: result.likeCount },
      );
      setLiked(result.liked);
    },
    onError: handleError,
  });

  const remove = useMutation({
    mutationFn: async (target: Removal) => {
      const error = target.type === "post"
        ? await deletePublishedPost(target.id)
        : await deletePublishedComment(post.id, target.id);
      if (error) throw new ApiRequestError(error);
    },
    onSuccess: async (_result, target) => {
      setRemoval(null);
      if (target.type === "post") {
        router.replace("/blog");
        router.refresh();
        return;
      }
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData<PostDetail>(
        key,
        (previous) =>
          previous && {
            ...previous,
            comments: previous.comments.filter((item) => item.id !== target.id),
          },
      );
      void cache.invalidateQueries({ queryKey: commentsKey });
      void detail.refetch();
    },
    onError: (error) => {
      setRemoval(null);
      handleError(error);
    },
  });

  async function saved(comment: PostComment) {
    setEditing(null);
    const isNew =
      !data.comments.some((item) => item.id === comment.id) &&
      !(commentPages.data?.data ?? []).some((item) => item.id === comment.id);
    await cache.cancelQueries({ queryKey: key });
    cache.setQueryData<PostDetail>(key, (previous) => {
      if (!previous) return previous;
      if (!isNew) {
        return {
          ...previous,
          comments: previous.comments.map((item) =>
            item.id === comment.id ? comment : item,
          ),
        };
      }
      const total = previous.commentsMeta.total + 1;
      return {
        ...previous,
        // GEN-05: page 1 never holds more than 10 rows.
        comments:
          previous.comments.length < previous.commentsMeta.limit
            ? [...previous.comments, comment]
            : previous.comments,
        commentsMeta: {
          ...previous.commentsMeta,
          total,
          totalPages: Math.ceil(total / previous.commentsMeta.limit),
        },
      };
    });
    if (isNew) {
      // BLG-05: comments are oldest first, so a new one lands on the last page.
      const limit = data.commentsMeta.limit || 10;
      setCommentPage(Math.max(1, Math.ceil((data.commentsMeta.total + 1) / limit)));
    }
    void cache.invalidateQueries({ queryKey: commentsKey });
    void detail.refetch();
  }

  if (detail.error instanceof ApiRequestError && detail.error.status === 404) {
    return <p role="status">This post is no longer available.</p>;
  }

  return (
    <section aria-label="Post interactions" className="min-w-0 space-y-8">
      <div className="flex flex-wrap items-center gap-2 border-y border-border py-3">
        <Button
          variant={liked ? "secondary" : "outline"}
          type="button"
          disabled={isLoading || like.isPending}
          aria-pressed={liked ?? undefined}
          onClick={() => {
            if (!user) {
              redirectToLogin();
              return;
            }
            setNotice("");
            like.mutate(liked === true);
          }}
          {...triggerProps}
        >
          <HeartIcon
            ref={ref}
            duration={0.75}
            size={16}
            aria-hidden="true"
            className={cn(liked && "[&_svg]:fill-current")}
          />
          {liked ? "Liked" : "Like"} <span aria-hidden="true">·</span>{" "}
          {data.likeCount}
        </Button>
        <span className="sr-only" aria-live="polite">
          {data.likeCount} {data.likeCount === 1 ? "like" : "likes"}
        </span>
        <CopyButton
          value={shareUrl}
          label="Copy link"
          size="sm"
          variant="ghost"
          successMessage="Post link copied."
        />
        <ReportContentButton targetType="post" targetId={post.id} size="icon" />
        {owner && (
          <>
            <Button asChild variant="ghost" size="sm">
              <Link href={`${postPath}/edit`}>Edit post</Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setNotice("");
                setRemoval({ type: "post", id: post.id });
              }}
            >
              Delete post
            </Button>
          </>
        )}
      </div>
      {notice && (
        <p role="alert" className="text-sm text-status-danger">
          {notice}
        </p>
      )}
      <section aria-labelledby={`comments-${post.id}`} className="space-y-5">
        <h2
          id={`comments-${post.id}`}
          className="font-display text-2xl font-semibold"
        >
          Comments ({commentsMeta.total})
        </h2>
        {commentPage > 1 && commentPages.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading comments…
          </p>
        ) : commentPage > 1 && commentPages.isError ? (
          <p role="alert" className="text-sm text-status-danger">
            We couldn’t load page {commentPage} of the comments.
          </p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : (
          <ol className="divide-y divide-border">
            <AnimatePresence mode="popLayout" initial={false}>
              {comments.map((comment) => (
                <m.li
                  key={comment.id}
                  layout
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  className="min-w-0 space-y-2 py-4"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="break-words font-semibold [overflow-wrap:anywhere]">
                      {comment.author.id ? (
                        <Link
                          href={`/authors/${encodeURIComponent(comment.author.id)}`}
                          className="hover:underline"
                        >
                          {comment.author.name}
                        </Link>
                      ) : (
                        comment.author.name
                      )}
                    </span>
                    <time
                      dateTime={comment.createdAt}
                      className="text-xs text-muted-foreground"
                    >
                      {formatInTimeZone(comment.createdAt, "UTC", "date")}
                    </time>
                  </div>
                  {editing === comment.id ? (
                    <CommentForm
                      postId={post.id}
                      comment={comment}
                      onSaved={saved}
                      onCancel={() => setEditing(null)}
                    />
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                        {comment.body}
                      </p>
                      <div className="flex flex-wrap items-center gap-1">
                        <ReportContentButton
                          targetType="comment"
                          targetId={comment.id}
                          size="icon"
                        />
                        {user && user.id === comment.author.id && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditing(comment.id)}
                            >
                              Edit comment
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setNotice("");
                                setRemoval({ type: "comment", id: comment.id });
                              }}
                            >
                              Delete comment
                            </Button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </m.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
        <PaginationBar meta={commentsMeta} onPageChange={setCommentPage} />
        <CommentForm postId={post.id} onSaved={saved} />
      </section>
      <ConfirmDialog
        open={removal !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoval(null);
        }}
        title={
          removal?.type === "post"
            ? "Delete this post?"
            : "Delete this comment?"
        }
        description={
          removal?.type === "post"
            ? "This permanently removes the post, its comments, and its likes."
            : "This permanently removes your comment from the discussion."
        }
        confirmLabel={
          removal?.type === "post" ? "Delete post" : "Delete comment"
        }
        isPending={remove.isPending}
        onConfirm={() => {
          if (removal) remove.mutate(removal);
        }}
      />
    </section>
  );
}

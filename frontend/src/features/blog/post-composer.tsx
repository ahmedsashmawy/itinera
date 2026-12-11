'use client';

import { useId, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { KiboTagsInput } from '@/components/kibo/tags';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ApiRequestError } from '@/lib/api/types';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';
import type { ComposerPost } from './authoring-types';
import { DeletePostButton } from './delete-post-button';
import { ItineraryPicker } from './itinerary-picker';
import { savePost, savePostItinerary } from './post-actions';
import { PostPhotos } from './post-photos';

const fields = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(200, 'Use up to 200 characters.'),
  body: z
    .string()
    .trim()
    .min(1, 'Write the text of your post.')
    .max(20000, 'Use up to 20,000 characters.'),
  tags: z.array(z.string().trim().min(1).max(30)).max(5, 'Choose up to five tags.'),
  status: z.enum(['draft', 'published']),
});
type Values = z.infer<typeof fields>;
const labels = { title: 'Title', body: 'Post text', tags: 'Tags', status: 'Visibility' };

export function PostComposer({ post }: { post?: ComposerPost }) {
  const id = useId();
  const router = useRouter();
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [formError, setFormError] = useState('');
  const [savedItineraryId, setSavedItineraryId] = useState(post?.itineraryId ?? null);
  const [itineraryId, setItineraryId] = useState(savedItineraryId);
  const [savingItinerary, setSavingItinerary] = useState(false);
  const [itineraryFeedback, setItineraryFeedback] = useState<{
    role: 'alert' | 'status';
    message: string;
  } | null>(null);
  const busy = useRef(false);
  const [navigating, startNavigation] = useTransition();
  const form = useForm<Values>({
    resolver: zodResolver(fields),
    defaultValues: {
      title: post?.title ?? '',
      body: post?.body ?? '',
      tags: post?.tags ?? [],
      status: post?.status ?? 'draft',
    },
  });
  const [title, body, visibility] = useWatch({
    control: form.control,
    name: ['title', 'body', 'status'],
  });
  const { errors, submitCount, isSubmitting } = form.formState;
  const summary = (Object.keys(labels) as Array<keyof Values>)
    .filter((name) => errors[name])
    .map((name) => ({ fieldId: `${id}-${name}`, label: labels[name] }));
  const submitLabel =
    visibility === 'published'
      ? post?.status === 'published'
        ? 'Save changes'
        : 'Publish post'
      : post?.status === 'published'
        ? 'Move to drafts'
        : 'Save draft';

  async function submit(values: Values) {
    if (busy.current || navigating) return;
    busy.current = true;
    setFormError('');
    setNeedsSignIn(false);
    try {
      if (post && itineraryId !== savedItineraryId) await persistItinerary(post.id);
      const result = await savePost(post?.id ?? null, values, post ? null : itineraryId);
      if (!result.ok) throw new ApiRequestError(result.error);
      toast.success(values.status === 'published' ? 'Published post saved.' : 'Draft saved.');
      form.reset(post ? values : undefined);
      startNavigation(() => {
        if (values.status === 'published') router.push('/blog/mine');
        else if (!post) router.replace(`/blog/${result.data.id}/edit`);
        else router.refresh();
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) setNeedsSignIn(true);
      else setFormError(applyApiErrors(form, error));
    } finally {
      busy.current = false;
    }
  }

  async function persistItinerary(postId: string) {
    setItineraryFeedback(null);
    const result = await savePostItinerary(postId, itineraryId);
    if (!result.ok) throw new ApiRequestError(result.error);
    setSavedItineraryId(result.data.itineraryId);
    setItineraryId(result.data.itineraryId);
    return result.data.itineraryId;
  }

  async function updateItinerary() {
    if (!post || busy.current || navigating || itineraryId === savedItineraryId) return;
    busy.current = true;
    setSavingItinerary(true);
    setNeedsSignIn(false);
    try {
      const saved = await persistItinerary(post.id);
      setItineraryFeedback({
        role: 'status',
        message: saved ? 'Itinerary attached.' : 'Itinerary removed.',
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) setNeedsSignIn(true);
      else {
        setItineraryFeedback({
          role: 'alert',
          message: error instanceof Error ? error.message : 'Could not save the itinerary. Try again.',
        });
      }
    } finally {
      busy.current = false;
      setSavingItinerary(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="space-y-4">
        <Link
          href="/blog/mine"
          className="rounded-sm text-sm font-medium text-primary underline underline-offset-4"
        >
          My blog
        </Link>
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          {post ? 'Edit post' : 'Write a post'}
        </h1>
      </header>
      <form noValidate onSubmit={(event) => void form.handleSubmit(submit)(event)} className="space-y-6">
        <FormErrorSummary errors={summary} submitCount={submitCount} />
        {needsSignIn && (
          <p role="alert" className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm">
            Your session expired.{' '}
            <Link href="/login" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
              Sign in in a new tab
            </Link>{' '}
            and try saving again here. Your edits are still in this tab.
          </p>
        )}
        {formError && (
          <p
            role="alert"
            className="rounded-md border border-status-danger-border bg-status-danger-bg p-3 text-sm text-status-danger"
          >
            {formError}
          </p>
        )}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor={`${id}-title`}>Title</Label>
            <span id={`${id}-title-count`} className="text-xs tabular-nums text-muted-foreground">
              {title.length} / 200
            </span>
          </div>
          <Input
            {...form.register('title')}
            id={`${id}-title`}
            required
            maxLength={200}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? `${id}-title-count ${id}-title-error` : `${id}-title-count`}
          />
          {errors.title && (
            <p id={`${id}-title-error`} className="text-sm text-destructive">
              {errors.title.message}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor={`${id}-body`}>Post text</Label>
            <span id={`${id}-body-count`} className="text-xs tabular-nums text-muted-foreground">
              {body.length.toLocaleString('en-US')} / 20,000
            </span>
          </div>
          <Textarea
            {...form.register('body')}
            id={`${id}-body`}
            rows={10}
            required
            maxLength={20000}
            className="min-h-56 resize-y bg-card leading-relaxed"
            aria-invalid={!!errors.body}
            aria-describedby={errors.body ? `${id}-body-count ${id}-body-error` : `${id}-body-count`}
          />
          {errors.body && (
            <p id={`${id}-body-error`} className="text-sm text-destructive">
              {errors.body.message}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-tags`}>Tags</Label>
          <Controller
            name="tags"
            control={form.control}
            render={({ field }) => (
              <KiboTagsInput
                id={`${id}-tags`}
                value={field.value}
                onChange={field.onChange}
                maxTags={5}
                maxTagLength={30}
                ariaDescribedBy={errors.tags ? `${id}-tags-error` : undefined}
              />
            )}
          />
          {errors.tags && (
            <p id={`${id}-tags-error`} className="text-sm text-destructive">
              {errors.tags.message}
            </p>
          )}
        </div>
        {!post && (
          <ItineraryPicker
            value={itineraryId}
            onChange={setItineraryId}
            disabled={isSubmitting || navigating}
          />
        )}
        <div className="space-y-2 border-t border-border pt-5">
          <Label htmlFor={`${id}-status`}>Visibility</Label>
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(next) => field.onChange(next as Values['status'])}
              >
                <SelectTrigger
                  id={`${id}-status`}
                  aria-describedby={`${id}-visibility-help`}
                  className="w-full sm:max-w-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          <p id={`${id}-visibility-help`} className="text-sm text-muted-foreground">
            {visibility === 'draft'
              ? 'Only you can read this draft.'
              : 'Anyone can read this post once you publish it.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="accent" disabled={isSubmitting || navigating || savingItinerary}>
            {isSubmitting || navigating ? 'Saving…' : submitLabel}
          </Button>
          {post?.status === 'published' && (
            <Button asChild variant="outline">
              <Link href={`/blog/${post.id}`}>View post</Link>
            </Button>
          )}
        </div>
      </form>
      {post && (
        <section aria-label="Post itinerary" className="space-y-3 border-t border-border pt-6">
          <ItineraryPicker
            value={itineraryId}
            onChange={(value) => {
              setItineraryId(value);
              setItineraryFeedback(null);
            }}
            disabled={isSubmitting || navigating || savingItinerary}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              type="button"
              disabled={itineraryId === savedItineraryId || isSubmitting || navigating || savingItinerary}
              onClick={() => void updateItinerary()}
            >
              {savingItinerary ? 'Saving itinerary…' : 'Save itinerary'}
            </Button>
            {itineraryId !== savedItineraryId && (
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting || navigating || savingItinerary}
                onClick={() => {
                  setItineraryId(savedItineraryId);
                  setItineraryFeedback(null);
                }}
              >
                Cancel itinerary change
              </Button>
            )}
          </div>
          {itineraryFeedback && (
            <p
              role={itineraryFeedback.role}
              className={itineraryFeedback.role === 'alert' ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
            >
              {itineraryFeedback.message}
            </p>
          )}
        </section>
      )}
      <section aria-labelledby={`${id}-photo-heading`} className="space-y-4 border-t border-border pt-6">
        <h2 id={`${id}-photo-heading`} className="font-display text-2xl font-semibold">
          Photos
        </h2>
        {post ? (
          <PostPhotos postId={post.id} initialImages={post.images} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Save a draft to attach up to five photos before publishing.
          </p>
        )}
      </section>
      {post && (
        <div className="border-t border-border pt-4">
          <DeletePostButton id={post.id} title={post.title} returnTo="/blog/mine" />
        </div>
      )}
    </div>
  );
}

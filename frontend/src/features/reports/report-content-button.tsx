'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { FlagIcon } from '@/components/icons/flag-icon';
import { useIconTrigger } from '@/components/icons/use-icon-trigger';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-context';
import { applyApiErrors } from '@/lib/forms/apply-api-errors';

export interface ReportContentButtonProps {
  targetType: 'post' | 'comment' | 'review' | 'itinerary';
  targetId: string;
  label?: string;
  size?: 'sm' | 'icon';
}

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'Tell us why this content should be reviewed.')
    .max(1000, 'Keep your reason under 1000 characters.'),
});

type ReportFormValues = z.infer<typeof reportSchema>;

const TARGET_LABELS: Record<ReportContentButtonProps['targetType'], string> = {
  post: 'post',
  comment: 'comment',
  review: 'review',
  itinerary: 'itinerary',
};

/**
 * GEN-09 / ACC-10: Guests are sent to login with their place preserved; signed-in
 * users submit a short, validated reason. A duplicate report is a normal outcome,
 * not an unhandled rejection.
 */
export function ReportContentButton({
  targetType,
  targetId,
  label = 'Report',
  size = 'sm',
}: ReportContentButtonProps) {
  const { user, isLoading, redirectToLogin } = useAuth();
  const [open, setOpen] = React.useState(false);
  const [duplicateMessage, setDuplicateMessage] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const { ref, triggerProps } = useIconTrigger();

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { reason: '' },
  });
  const isSubmitting = form.formState.isSubmitting;

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && !user) {
      redirectToLogin();
      return;
    }
    setOpen(nextOpen);
    if (!nextOpen) {
      setDuplicateMessage(null);
      setFormError(null);
      form.reset();
    }
  };

  const onSubmit = form.handleSubmit(async ({ reason }) => {
    setDuplicateMessage(null);
    setFormError(null);
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType, targetId, reason: reason.trim() }),
      });
      setOpen(false);
      form.reset();
      toast.success('Report submitted. Thank you for helping review this content.');
    } catch (error) {
      if (error instanceof ApiRequestError && error.code === 'DUPLICATE') {
        const message = 'You have already reported this item.';
        setDuplicateMessage(message);
        toast.error(message);
        return;
      }
      if (error instanceof ApiRequestError && error.status === 401) {
        setOpen(false);
        redirectToLogin();
        return;
      }
      const message = applyApiErrors(form, error);
      setFormError(message);
      toast.error(message);
    }
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={size}
          disabled={isLoading}
          aria-label={size === 'icon' ? `${label} this ${TARGET_LABELS[targetType]}` : undefined}
          title={size === 'icon' ? `${label} this ${TARGET_LABELS[targetType]}` : undefined}
          {...triggerProps}
        >
          <FlagIcon ref={ref} size={16} aria-hidden="true" data-icon="inline-start" />
          {size === 'icon' ? null : label}
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this {TARGET_LABELS[targetType]}</DialogTitle>
          <DialogDescription>
            Tell the moderation team what is wrong. Your report is private and one report per item
            is allowed.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`report-reason-${targetType}-${targetId}`}>Reason</Label>
            <Textarea
              id={`report-reason-${targetType}-${targetId}`}
              placeholder="For example: spam, harassment, or misleading information."
              maxLength={1000}
              aria-invalid={Boolean(form.formState.errors.reason)}
              aria-describedby={
                form.formState.errors.reason
                  ? `report-reason-error-${targetType}-${targetId}`
                  : undefined
              }
              {...form.register('reason')}
            />
            {form.formState.errors.reason ? (
              <p
                id={`report-reason-error-${targetType}-${targetId}`}
                role="alert"
                className="text-sm text-destructive"
              >
                {form.formState.errors.reason.message}
              </p>
            ) : null}
          </div>

          {duplicateMessage ? (
            <Alert variant="warning" role="status">
              <WarningCircleIcon aria-hidden="true" />
              <AlertTitle>Already reported</AlertTitle>
              <AlertDescription>{duplicateMessage}</AlertDescription>
            </Alert>
          ) : null}

          {formError ? (
            <Alert variant="destructive">
              <WarningCircleIcon aria-hidden="true" />
              <AlertTitle>Could not submit report</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Submitting…' : 'Submit report'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

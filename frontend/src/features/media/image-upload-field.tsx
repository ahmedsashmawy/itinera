'use client';

import * as React from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { KiboDropzone } from '@/components/kibo/dropzone';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';

export interface ImageUploadFieldProps {
  uploadUrl: string;
  maxFiles: number;
  existingCount: number;
  onUploaded: (result: unknown) => void;
  label?: string;
}

/**
 * GEN-08: Shared upload wrapper over KiboDropzone. Sends one file per request
 * under Multer's `file` field name, sequentially, and reports each result back
 * to the consuming lane so it can own the media state.
 */
export function ImageUploadField({
  uploadUrl,
  maxFiles,
  existingCount,
  onUploaded,
  label = 'Upload images',
}: ImageUploadFieldProps) {
  const remaining = Math.max(0, maxFiles - existingCount);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [batch, setBatch] = React.useState(0);

  const reportError = React.useCallback((message: string) => {
    setErrorMessage(message);
    toast.error(message);
  }, []);

  const uploadSequentially = React.useCallback(
    async (files: File[]) => {
      if (uploading || files.length === 0 || remaining === 0) return;

      setUploading(true);
      setErrorMessage(null);
      let uploaded = 0;

      try {
        for (const file of files) {
          if (uploaded >= remaining) break;
          const formData = new FormData();
          formData.append('file', file);
          const result = await apiFetch<unknown>(uploadUrl, {
            method: 'POST',
            body: formData,
          });
          onUploaded(result);
          uploaded += 1;
        }
        if (uploaded > 0) {
          toast.success(`${uploaded} image${uploaded === 1 ? '' : 's'} uploaded.`);
        }
      } catch (error) {
        const rejected =
          error instanceof ApiRequestError && error.code === 'UPLOAD_REJECTED';
        const message = rejected
          ? error.message || 'That image was rejected. Use a JPEG or PNG under 5 MB.'
          : error instanceof Error
            ? error.message
            : 'Upload failed. Please try again.';
        reportError(message);
      } finally {
        // Remount KiboDropzone after every attempt, successful or failed, so its
        // internal selection cannot retain files that were already processed.
        if (files.length > 0) {
          setBatch((current) => current + 1);
        }
        setUploading(false);
      }
    },
    [onUploaded, remaining, reportError, uploadUrl, uploading],
  );

  return (
    <div className="flex flex-col gap-3">
      {errorMessage ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" weight="duotone" />
          <AlertTitle>Upload not accepted</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {remaining === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-surface-subtle/50 px-4 py-6 text-center text-sm text-muted-foreground">
          {label} — all {maxFiles} image{maxFiles === 1 ? '' : 's'} added.
        </p>
      ) : (
        <KiboDropzone
          key={`${uploadUrl}-${batch}`}
          maxFiles={remaining}
          disabled={uploading}
          label={uploading ? 'Uploading images…' : label}
          helperText={`${remaining} image${remaining === 1 ? '' : 's'} remaining. JPEG or PNG, up to 5 MB each.`}
          onFilesAccepted={uploadSequentially}
          onError={reportError}
        />
      )}

      {uploading ? (
        <p role="status" className="text-xs text-muted-foreground">
          Uploading images one at a time…
        </p>
      ) : null}
    </div>
  );
}

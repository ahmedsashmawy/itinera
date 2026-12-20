'use client';

import * as React from 'react';
import { CircleAlert as WarningCircleIcon } from 'lucide-react';
import { toast } from 'sonner';
import { KiboDropzone } from '@/components/kibo/dropzone';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { apiFetch } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/types';
import { ImageCropDialog } from './image-crop-dialog';

export interface ImageUploadFieldProps {
  uploadUrl: string;
  maxFiles: number;
  existingCount: number;
  onUploaded: (result: unknown) => void;
  label?: string;
  /**
   * Width divided by height (for example 3 / 2) to offer a crop step before
   * uploading each photo. Omit for logos or media that should stay uncropped.
   */
  cropAspect?: number;
}

/**
 * GEN-08: Shared upload wrapper over KiboDropzone. Sends one file per request
 * under Multer's `file` field name, sequentially, and reports each result back
 * to the consuming lane so it can own the media state. When `cropAspect` is
 * set, each selected photo is framed in ImageCropDialog before the batch uploads.
 */
export function ImageUploadField({
  uploadUrl,
  maxFiles,
  existingCount,
  onUploaded,
  label = 'Upload images',
  cropAspect,
}: ImageUploadFieldProps) {
  const remaining = Math.max(0, maxFiles - existingCount);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [batch, setBatch] = React.useState(0);
  const [cropQueue, setCropQueue] = React.useState<File[]>([]);
  const [cropToken, setCropToken] = React.useState(0);
  const cropResultsRef = React.useRef<File[]>([]);
  const activeCrop = cropQueue[0] ?? null;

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

  const handleFilesAccepted = React.useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      if (!cropAspect) {
        void uploadSequentially(files);
        return;
      }
      setErrorMessage(null);
      cropResultsRef.current = [];
      setCropQueue(files);
      setCropToken((current) => current + 1);
    },
    [cropAspect, uploadSequentially],
  );

  const finishCrop = React.useCallback(
    (cropped: File | null, cancelled = false) => {
      if (cancelled) {
        cropResultsRef.current = [];
        setCropQueue([]);
        setErrorMessage(null);
        setBatch((current) => current + 1);
        return;
      }
      const results = cropped ? [...cropResultsRef.current, cropped] : cropResultsRef.current;
      const rest = cropQueue.slice(1);
      if (rest.length === 0) {
        cropResultsRef.current = [];
        setCropQueue([]);
        void uploadSequentially(results);
        return;
      }
      cropResultsRef.current = results;
      setCropQueue(rest);
      setCropToken((current) => current + 1);
    },
    [cropQueue, uploadSequentially],
  );

  return (
    <div className="flex flex-col gap-3">
      {errorMessage ? (
        <Alert variant="destructive">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Upload not accepted</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {remaining === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-surface-subtle/50 px-4 py-6 text-center text-sm text-muted-foreground">
          {label}: all {maxFiles} image{maxFiles === 1 ? '' : 's'} added.
        </p>
      ) : (
        <KiboDropzone
          key={`${uploadUrl}-${batch}`}
          maxFiles={remaining}
          disabled={uploading || activeCrop !== null}
          label={uploading ? 'Uploading images…' : label}
          helperText={`${remaining} image${remaining === 1 ? '' : 's'} remaining. JPEG or PNG, up to 5 MB each.${
            cropAspect ? ' You can frame each photo before upload.' : ''
          }`}
          onFilesAccepted={handleFilesAccepted}
          onError={reportError}
        />
      )}

      {cropAspect && activeCrop ? (
        <ImageCropDialog
          key={`${cropToken}-${activeCrop.name}-${activeCrop.size}`}
          file={activeCrop}
          aspect={cropAspect}
          onCropped={(cropped) => finishCrop(cropped)}
          onCancel={() => finishCrop(null, true)}
        />
      ) : null}

      {uploading ? (
        <p role="status" className="text-xs text-muted-foreground">
          Uploading images one at a time…
        </p>
      ) : null}
    </div>
  );
}

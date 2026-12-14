'use client';

import * as React from 'react';
import { useReducedMotion } from 'motion/react';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { Image as ImageIcon, X as XIcon } from 'lucide-react';
import { CloudUploadIcon } from '@/components/icons/cloud-upload-icon';
import type { AnimatedIconHandle } from '@/components/icons/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

export interface KiboDropzoneProps {
  onFilesAccepted: (files: File[]) => void;
  onError?: (message: string) => void;
  maxFiles?: number;
  maxSizeBytes?: number;
  disabled?: boolean;
  label?: string;
  helperText?: string;
  className?: string;
}

/**
 * GEN-08: Reusable JPEG/PNG upload zone enforcing the 5 MB backend cap client-side
 * before transmitting files to `/uploads`.
 */
export function KiboDropzone({
  onFilesAccepted,
  onError,
  maxFiles = 5,
  maxSizeBytes = MAX_BYTES,
  disabled = false,
  label = 'Upload JPEG or PNG images',
  helperText,
  className,
}: KiboDropzoneProps) {
  const [selectedFiles, setSelectedFiles] = React.useState<File[]>([]);
  const sizeLabel =
    maxSizeBytes >= 1024 * 1024
      ? `${Number((maxSizeBytes / (1024 * 1024)).toFixed(1))} MB`
      : `${Math.max(1, Math.round(maxSizeBytes / 1024))} KB`;
  const effectiveHelper =
    helperText ?? `Maximum ${sizeLabel} per file. Only JPEG and PNG files are accepted.`;

  const handleDrop = React.useCallback(
    (accepted: File[], rejections: FileRejection[]) => {
      if (rejections.length > 0) {
        const firstErr = rejections[0]?.errors[0];
        const reason =
          firstErr?.code === 'file-too-large'
            ? `File exceeds the ${sizeLabel} size limit.`
            : firstErr?.code === 'file-invalid-type'
              ? 'Only JPEG and PNG image files are allowed.'
              : firstErr?.message ?? 'Upload rejected.';
        onError?.(reason);
      }
      if (accepted.length > 0) {
        const next =
          maxFiles === 1
            ? accepted.slice(0, 1)
            : accepted.reduce(
                (acc, file) => {
                  const exists = acc.some(
                    (f) =>
                      f.name === file.name &&
                      f.size === file.size &&
                      f.lastModified === file.lastModified,
                  );
                  if (!exists && acc.length < maxFiles) {
                    acc.push(file);
                  }
                  return acc;
                },
                [...selectedFiles],
              );
        setSelectedFiles(next);
        onFilesAccepted(next);
      }
    },
    [maxFiles, onError, onFilesAccepted, selectedFiles, sizeLabel],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop: handleDrop,
    accept: ALLOWED_TYPES,
    maxSize: maxSizeBytes,
    maxFiles,
    multiple: maxFiles > 1,
    disabled,
  });

  const cloudUploadRef = React.useRef<AnimatedIconHandle>(null);
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (isDragActive) {
      if (!shouldReduceMotion) cloudUploadRef.current?.startAnimation();
    } else {
      cloudUploadRef.current?.stopAnimation();
    }
  }, [isDragActive, shouldReduceMotion]);

  const removeFile = (index: number) => {
    const next = selectedFiles.filter((_, idx) => idx !== index);
    setSelectedFiles(next);
    onFilesAccepted(next);
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* The file input sits outside the button so the button has no nested
          interactive content; its name comes from the visible label and helper. */}
      <input {...getInputProps({ 'aria-hidden': true, tabIndex: -1 })} />
      <div
        {...getRootProps({
          role: 'button',
        })}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-card p-6 text-center transition-colors duration-150 hover:border-primary hover:bg-surface-subtle/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          isDragActive && 'border-primary bg-surface-subtle',
          isDragReject && 'border-destructive bg-status-danger-bg/40',
          !disabled && 'active:scale-[0.99] motion-reduce:active:scale-100',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-surface-subtle text-primary">
          {isDragActive ? (
            <CloudUploadIcon ref={cloudUploadRef} size={20} aria-hidden="true" className="size-5" />
          ) : (
            <ImageIcon aria-hidden="true" className="size-5" />
          )}
        </div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{effectiveHelper}</p>
      </div>

      {selectedFiles.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {selectedFiles.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-subtle/60 px-3 py-2 text-xs"
            >
              <span className="truncate font-medium text-foreground">
                {file.name}{' '}
                <span className="font-mono text-muted-foreground tabular-nums">
                  ({(file.size / 1024).toFixed(0)} KB)
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeFile(idx)}
                aria-label={`Remove ${file.name}`}
                className="relative size-8 before:absolute before:-inset-1 before:content-['']"
              >
                <XIcon aria-hidden="true" className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

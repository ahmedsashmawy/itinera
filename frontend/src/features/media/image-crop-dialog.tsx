'use client';

import * as React from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import 'react-easy-crop/react-easy-crop.css';
import { CircleAlert as AlertCircleIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { cropImageFile } from './crop-image';

export interface ImageCropDialogProps {
  file: File;
  /** Width divided by height, e.g. 3 / 2. */
  aspect: number;
  onCropped: (file: File) => void;
  onCancel: () => void;
}

const ASPECT_LABELS: Array<[number, string]> = [
  [1, '1:1'],
  [3 / 2, '3:2'],
  [4 / 3, '4:3'],
  [16 / 10, '16:10'],
  [16 / 9, '16:9'],
  [21 / 9, '21:9'],
  [4 / 5, '4:5'],
  [3 / 4, '3:4'],
];

export function cropAspectLabel(aspect: number): string {
  const match = ASPECT_LABELS.find(([value]) => Math.abs(value - aspect) < 0.01);
  return match ? match[1] : `${aspect.toFixed(2)}:1`;
}

function createPreview(file: File): { url: string | null; error: string | null } {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return {
      url: null,
      error: 'This photo could not be prepared for cropping. Use the original instead.',
    };
  }
  try {
    return { url: URL.createObjectURL(file), error: null };
  } catch {
    return {
      url: null,
      error: 'This photo could not be prepared for cropping. Use the original instead.',
    };
  }
}

/**
 * Optional crop-before-upload step built on the already-installed
 * react-easy-crop package. The crop only runs on the client; logos skip it by
 * omitting `cropAspect` on ImageUploadField.
 */
export function ImageCropDialog({
  file,
  aspect,
  onCropped,
  onCancel,
}: ImageCropDialogProps) {
  // The parent remounts this dialog for each queued file, so the object URL is
  // created once against a fresh instance and revoked when that instance goes.
  const [preview] = React.useState(() => createPreview(file));
  const [crop, setCrop] = React.useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [croppedPixels, setCroppedPixels] = React.useState<Area | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(preview.error);
  const zoomLabelId = React.useId();
  const ratioLabel = cropAspectLabel(aspect);
  const imageUrl = preview.url;

  React.useEffect(() => {
    const url = preview.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [preview.url]);

  const handleCropComplete = React.useCallback((_: Area, area: Area) => {
    setCroppedPixels(area);
  }, []);

  async function applyCrop() {
    if (!croppedPixels || applying) return;
    setApplying(true);
    setError(null);
    try {
      const cropped = await cropImageFile(file, croppedPixels);
      onCropped(cropped);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The photo could not be cropped. Try again or use the original.',
      );
      setApplying(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !applying) onCancel();
      }}
    >
      <DialogContent className="max-w-2xl gap-4 p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>Crop photo</DialogTitle>
          <DialogDescription>
            Frame <span className="break-all">{file.name}</span> at {ratioLabel}. Drag to
            reposition, or zoom in for a tighter crop.
          </DialogDescription>
        </DialogHeader>

        <div className="relative h-64 w-full overflow-hidden rounded-lg border border-border bg-surface-subtle sm:h-80">
          {imageUrl ? (
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              minZoom={1}
              maxZoom={3}
              showGrid
              zoomWithScroll={false}
              objectFit="contain"
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
              mediaProps={{ alt: `Photo preview of ${file.name}` }}
              cropperProps={{
                role: 'group',
                'aria-label': 'Crop framing area. Drag or use the arrow keys to reposition.',
              }}
            />
          ) : (
            <p
              role="status"
              className="flex h-full items-center justify-center text-sm text-muted-foreground"
            >
              Preparing preview…
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span id={zoomLabelId} className="text-xs font-medium text-foreground">
            Zoom
          </span>
          <Slider
            aria-labelledby={zoomLabelId}
            min={1}
            max={3}
            step={0.05}
            value={[zoom]}
            onValueChange={(values) => setZoom(values[0] ?? 1)}
            disabled={!imageUrl || applying}
            className="flex-1"
          />
          <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
        </div>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-status-danger-border bg-status-danger-bg/50 px-3 py-2 text-sm text-status-danger"
          >
            <AlertCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={applying}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onCropped(file)}
            disabled={applying}
          >
            Use original
          </Button>
          <Button
            type="button"
            onClick={() => void applyCrop()}
            disabled={applying || !imageUrl || !croppedPixels}
          >
            {applying ? 'Cropping…' : 'Use cropped photo'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

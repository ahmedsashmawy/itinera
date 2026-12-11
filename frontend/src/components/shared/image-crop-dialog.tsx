'use client';

import * as React from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { CropIcon } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export interface ImageCropDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageSrc: string;
  fileName?: string;
  aspect?: number;
  onCropped: (file: File) => void;
}

async function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener('load', () => resolve(img));
    img.addEventListener('error', () => reject(new Error('Could not load image for cropping.')));
    img.crossOrigin = 'anonymous';
    img.src = src;
  });
}

async function cropImageToFile(
  imageSrc: string,
  cropArea: Area,
  fileName: string,
): Promise<File> {
  const image = await loadHtmlImage(imageSrc);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(cropArea.width));
  canvas.height = Math.max(1, Math.round(cropArea.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.drawImage(
    image,
    cropArea.x,
    cropArea.y,
    cropArea.width,
    cropArea.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Could not export cropped image.'));
      },
      'image/jpeg',
      0.92,
    );
  });

  const normalizedName = fileName.replace(/\.[^.]+$/, '') || 'cover';
  return new File([blob], `${normalizedName}.jpg`, { type: 'image/jpeg' });
}

/**
 * Interactive cover-photo cropper dialog (`react-easy-crop`) for hotel galleries and blog covers.
 */
export function ImageCropDialog({
  open,
  onOpenChange,
  imageSrc,
  fileName = 'cover.jpg',
  aspect = 16 / 9,
  onCropped,
}: ImageCropDialogProps) {
  const zoomId = React.useId();
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = React.useState<Area | null>(null);
  const [saving, setSaving] = React.useState(false);

  const handleCropComplete = React.useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleApply = async () => {
    if (!croppedAreaPixels) return;
    setSaving(true);
    try {
      const file = await cropImageToFile(imageSrc, croppedAreaPixels, fileName);
      onCropped(file);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CropIcon aria-hidden="true" className="size-5 text-primary" />
            Frame cover photo
          </DialogTitle>
          <DialogDescription>
            Drag to reposition and adjust zoom so your photo fits cleanly.
          </DialogDescription>
        </DialogHeader>

        <div className="relative h-72 w-full overflow-hidden rounded-xl border border-border bg-surface-subtle sm:h-80">
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={handleCropComplete}
          />
        </div>

        <div className="flex items-center gap-3">
          <Label htmlFor={zoomId} className="shrink-0 text-xs text-muted-foreground">
            Zoom
          </Label>
          <input
            id={zoomId}
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-primary"
          />
          <span className="w-10 text-right font-mono text-xs text-muted-foreground tabular-nums">
            {zoom.toFixed(1)}x
          </span>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={handleApply} disabled={saving || !croppedAreaPixels}>
            {saving ? 'Applying…' : 'Apply crop'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import type { Area } from 'react-easy-crop';

/** Keeps cropped output at a sensible web size and bounds canvas memory on mobile. */
export const MAX_CROPPED_EDGE = 4096;
export const MAX_CROPPED_BYTES = 5 * 1024 * 1024;

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}

function decodeWithImageElement(file: File): Promise<DecodedImage> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = 'async';

  return new Promise<DecodedImage>((resolve, reject) => {
    image.onload = () => {
      resolve({
        source: image,
        width: image.naturalWidth,
        height: image.naturalHeight,
        dispose: () => URL.revokeObjectURL(url),
      });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be opened for cropping. Use the original instead.'));
    };
    image.src = url;
  });
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> decoder used by older Safari releases.
    }
  }
  return decodeWithImageElement(file);
}

/**
 * Renders only the chosen crop into a new file. JPEG stays JPEG; PNG stays
 * PNG. The result must still satisfy the backend's JPEG/PNG 5 MB upload cap.
 */
export async function cropImageFile(file: File, pixels: Area): Promise<File> {
  if (!file.type.match(/^image\/(jpeg|png)$/)) {
    throw new Error('Only JPEG and PNG photos can be cropped.');
  }

  const image = await decodeImage(file);
  try {
    const x = Math.round(pixels.x);
    const y = Math.round(pixels.y);
    const width = Math.round(pixels.width);
    const height = Math.round(pixels.height);
    if (![x, y, width, height].every(Number.isFinite) || width < 1 || height < 1) {
      throw new Error('Choose a valid crop area and try again.');
    }

    const sx = Math.min(Math.max(0, x), image.width - 1);
    const sy = Math.min(Math.max(0, y), image.height - 1);
    const sw = Math.min(width, image.width - sx);
    const sh = Math.min(height, image.height - sy);
    if (sw < 1 || sh < 1) {
      throw new Error('Choose a valid crop area and try again.');
    }

    const scale = Math.min(1, MAX_CROPPED_EDGE / Math.max(sw, sh));
    const outputWidth = Math.max(1, Math.round(sw * scale));
    const outputHeight = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('This browser could not prepare the cropped photo. Use the original instead.');
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image.source, sx, sy, sw, sh, 0, 0, outputWidth, outputHeight);

    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, mimeType, mimeType === 'image/jpeg' ? 0.9 : undefined);
    });
    if (!blob) {
      throw new Error('The cropped photo could not be created. Try again or use the original.');
    }
    if (blob.size > MAX_CROPPED_BYTES) {
      throw new Error(
        'The cropped photo is larger than 5 MB. Try a tighter crop or use the original.',
      );
    }

    return new File([blob], file.name, {
      type: blob.type || mimeType,
      lastModified: file.lastModified,
    });
  } finally {
    image.dispose();
  }
}

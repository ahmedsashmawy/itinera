import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cropImageFile, MAX_CROPPED_BYTES, MAX_CROPPED_EDGE } from '../crop-image';

const closeBitmap = vi.hoisted(() => vi.fn());
const drawImage = vi.hoisted(() => vi.fn());
const toBlob = vi.hoisted(() => vi.fn());
let canvas: HTMLCanvasElement;
let context: CanvasRenderingContext2D;
let bitmap: ImageBitmap;
let createElementSpy: { mockRestore: () => void };

beforeEach(() => {
  closeBitmap.mockReset();
  drawImage.mockReset();
  toBlob.mockReset();
  toBlob.mockImplementation((callback: BlobCallback, type?: string) => {
    callback(new Blob(['cropped'], { type }));
  });
  context = {
    drawImage,
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
  } as unknown as CanvasRenderingContext2D;
  canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => context),
    toBlob,
  } as unknown as HTMLCanvasElement;
  bitmap = {
    width: 3000,
    height: 2000,
    close: closeBitmap,
  } as unknown as ImageBitmap;
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap));
  const originalCreateElement = document.createElement.bind(document);
  createElementSpy = vi
    .spyOn(document, 'createElement')
    .mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
      if (tagName === 'canvas') return canvas;
      return originalCreateElement(tagName, options);
    }) as typeof document.createElement);
});

afterEach(() => {
  createElementSpy.mockRestore();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cropImageFile', () => {
  it('draws only the selected area and keeps JPEG encoding', async () => {
    const file = new File(['original'], 'beach.jpg', {
      type: 'image/jpeg',
      lastModified: 123,
    });

    const result = await cropImageFile(file, {
      x: 100.4,
      y: 50.2,
      width: 1500.2,
      height: 1000,
    });

    expect(canvas.width).toBe(1500);
    expect(canvas.height).toBe(1000);
    expect(context.imageSmoothingEnabled).toBe(true);
    expect(context.imageSmoothingQuality).toBe('high');
    expect(drawImage).toHaveBeenCalledWith(bitmap, 100, 50, 1500, 1000, 0, 0, 1500, 1000);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.9);
    expect(result).toBeInstanceOf(File);
    expect(result.name).toBe('beach.jpg');
    expect(result.type).toBe('image/jpeg');
    expect(result.lastModified).toBe(123);
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  it('preserves PNG output and caps large crops at the max edge', async () => {
    bitmap = { width: 8000, height: 6000, close: closeBitmap } as unknown as ImageBitmap;
    const file = new File(['original'], 'floorplan.png', { type: 'image/png' });

    const result = await cropImageFile(file, {
      x: 1000,
      y: 1000,
      width: 6000,
      height: 4000,
    });

    expect(canvas.width).toBe(MAX_CROPPED_EDGE);
    expect(canvas.height).toBe(2731);
    expect(drawImage).toHaveBeenCalledWith(
      bitmap,
      1000,
      1000,
      6000,
      4000,
      0,
      0,
      MAX_CROPPED_EDGE,
      2731,
    );
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png', undefined);
    expect(result.type).toBe('image/png');
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  it('rejects crops that still exceed the upload size limit and disposes the bitmap', async () => {
    toBlob.mockImplementationOnce((callback: BlobCallback, type?: string) => {
      const oversized = new Blob(['x'], { type });
      Object.defineProperty(oversized, 'size', { value: MAX_CROPPED_BYTES + 1 });
      callback(oversized);
    });
    const file = new File(['original'], 'detail.jpg', { type: 'image/jpeg' });

    await expect(
      cropImageFile(file, { x: 0, y: 0, width: 100, height: 100 }),
    ).rejects.toThrow(/larger than 5 MB/i);
    expect(closeBitmap).toHaveBeenCalledOnce();
  });

  it('rejects an empty crop area before drawing', async () => {
    const file = new File(['original'], 'detail.png', { type: 'image/png' });

    await expect(
      cropImageFile(file, { x: 0, y: 0, width: 0, height: 100 }),
    ).rejects.toThrow(/valid crop area/i);
    expect(drawImage).not.toHaveBeenCalled();
    expect(toBlob).not.toHaveBeenCalled();
    expect(closeBitmap).toHaveBeenCalledOnce();
  });
});

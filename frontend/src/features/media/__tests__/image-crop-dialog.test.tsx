import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageCropDialog, cropAspectLabel } from '../image-crop-dialog';

const CROPPED_AREA = { x: 10, y: 20, width: 300, height: 200 };
const urlMocks = vi.hoisted(() => ({
  createObjectURL: vi.fn(() => 'blob:preview'),
  revokeObjectURL: vi.fn(),
}));
const cropMock = vi.hoisted(() => ({ cropImageFile: vi.fn() }));

vi.mock('../crop-image', () => cropMock);

vi.mock('react-easy-crop', async () => {
  const ReactModule = await import('react');
  function MockCropper({
    image,
    onCropComplete,
  }: {
    image: string;
    onCropComplete?: (area: unknown, pixels: typeof CROPPED_AREA) => void;
  }) {
    ReactModule.useEffect(() => {
      onCropComplete?.({ x: 0, y: 0, width: 100, height: 100 }, CROPPED_AREA);
    }, [image, onCropComplete]);
    return <div data-testid="cropper" data-image={image} />;
  }
  return { default: MockCropper };
});

function sourceFile() {
  return new File(['original'], 'beach.jpg', { type: 'image/jpeg', lastModified: 42 });
}

describe('ImageCropDialog', () => {
  beforeEach(() => {
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    urlMocks.createObjectURL.mockClear();
    urlMocks.revokeObjectURL.mockClear();
    cropMock.cropImageFile.mockReset();
    vi.stubGlobal(
      'URL',
      Object.assign(function MockURL() {}, {
        createObjectURL: urlMocks.createObjectURL,
        revokeObjectURL: urlMocks.revokeObjectURL,
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('labels common ratios for the crop description', () => {
    expect(cropAspectLabel(3 / 2)).toBe('3:2');
    expect(cropAspectLabel(4 / 3)).toBe('4:3');
    expect(cropAspectLabel(1.91)).toBe('1.91:1');
  });

  it('applies the chosen crop through cropImageFile', async () => {
    const file = sourceFile();
    const cropped = new File(['cropped'], 'beach.jpg', { type: 'image/jpeg' });
    cropMock.cropImageFile.mockResolvedValueOnce(cropped);
    const onCropped = vi.fn();

    render(
      <ImageCropDialog file={file} aspect={3 / 2} onCropped={onCropped} onCancel={vi.fn()} />,
    );

    expect(await screen.findByRole('dialog')).toHaveAccessibleDescription(/3:2/);
    expect(screen.getByTestId('cropper')).toHaveAttribute('data-image', 'blob:preview');
    const apply = screen.getByRole('button', { name: 'Use cropped photo' });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);

    await waitFor(() =>
      expect(cropMock.cropImageFile).toHaveBeenCalledWith(file, CROPPED_AREA),
    );
    expect(onCropped).toHaveBeenCalledWith(cropped);
  });

  it('keeps the dialog open with an error when cropping fails, then allows the original', async () => {
    const file = sourceFile();
    cropMock.cropImageFile.mockRejectedValueOnce(
      new Error('The cropped photo is larger than 5 MB.'),
    );
    const onCropped = vi.fn();

    render(
      <ImageCropDialog file={file} aspect={4 / 3} onCropped={onCropped} onCancel={vi.fn()} />,
    );
    const apply = screen.getByRole('button', { name: 'Use cropped photo' });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);

    expect(await screen.findByRole('alert')).toHaveTextContent('larger than 5 MB');
    expect(onCropped).not.toHaveBeenCalled();
    await waitFor(() => expect(apply).toBeEnabled());

    fireEvent.click(screen.getByRole('button', { name: 'Use original' }));
    expect(onCropped).toHaveBeenCalledWith(file);
    expect(cropMock.cropImageFile).toHaveBeenCalledOnce();
  });

  it('cancels without cropping and revokes the preview URL on unmount', async () => {
    const file = sourceFile();
    const onCancel = vi.fn();
    const { unmount } = render(
      <ImageCropDialog file={file} aspect={3 / 2} onCropped={vi.fn()} onCancel={onCancel} />,
    );

    expect(await screen.findByTestId('cropper')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(cropMock.cropImageFile).not.toHaveBeenCalled();

    unmount();
    expect(urlMocks.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });
});

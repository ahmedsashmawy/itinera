import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImageUploadField } from '../image-upload-field';

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: toastMock }));

vi.mock('../image-crop-dialog', () => ({
  ImageCropDialog: ({
    file,
    aspect,
    onCropped,
    onCancel,
  }: {
    file: File;
    aspect: number;
    onCropped: (file: File) => void;
    onCancel: () => void;
  }) => (
    <div role="dialog" aria-label={`Crop ${file.name}`}>
      <span data-testid="crop-aspect">{aspect}</span>
      <button
        type="button"
        onClick={() => onCropped(new File(['cropped'], `cropped-${file.name}`, { type: file.type }))}
      >
        Use cropped photo
      </button>
      <button type="button" onClick={() => onCropped(file)}>
        Use original
      </button>
      <button type="button" onClick={onCancel}>
        Cancel crop
      </button>
    </div>
  ),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function pngFile(name: string): File {
  return new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
}

describe('ImageUploadField', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  it('uploads remaining files sequentially with FormData field "file"', async () => {
    let active = 0;
    let maxActive = 0;
    const fetchMock = vi.fn(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return jsonResponse({ url: '/uploads/example.png' });
    });
    vi.stubGlobal('fetch', fetchMock);
    const onUploaded = vi.fn();

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/hotels/abc/images"
        maxFiles={3}
        existingCount={1}
        onUploaded={onUploaded}
      />,
    );
    const input = container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();

    fireEvent.change(input!, { target: { files: [pngFile('one.png'), pngFile('two.png')] } });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(maxActive).toBe(1);
    expect(onUploaded).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls) {
      const [url, init] = call as unknown as [string, RequestInit];
      expect(url).toBe('/api/hotels/abc/images');
      expect(init.method).toBe('POST');
      expect(init.body).toBeInstanceOf(FormData);
      expect((init.body as FormData).get('file')).toBeInstanceOf(File);
    }
    expect(toastMock.success).toHaveBeenCalledWith('2 images uploaded.');
  });

  it('shows an inline alert and toast for UPLOAD_REJECTED', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          statusCode: 400,
          error: 'UPLOAD_REJECTED',
          message: 'Only JPEG and PNG images are accepted.',
          details: [],
        },
        400,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/airlines/ms/logo"
        maxFiles={1}
        existingCount={0}
        onUploaded={vi.fn()}
      />,
    );
    const input = container.querySelector('input[type="file"]');
    fireEvent.change(input!, { target: { files: [pngFile('logo.png')] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only JPEG and PNG images are accepted.',
    );
    expect(toastMock.error).toHaveBeenCalledWith('Only JPEG and PNG images are accepted.');
  });

  it('resets the dropzone after a mid-batch failure so processed files are not reused', async () => {
    let attempt = 0;
    const fetchMock = vi.fn(async () => {
      attempt += 1;
      if (attempt === 2) {
        return jsonResponse(
          {
            statusCode: 400,
            error: 'UPLOAD_REJECTED',
            message: 'Only JPEG and PNG images are accepted.',
            details: [],
          },
          400,
        );
      }
      return jsonResponse({ url: '/uploads/example.png' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/hotels/abc/images"
        maxFiles={2}
        existingCount={0}
        onUploaded={vi.fn()}
      />,
    );
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [pngFile('one.png'), pngFile('two.png')] },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only JPEG and PNG images are accepted.',
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove one.png' })).not.toBeInTheDocument(),
    );

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [pngFile('three.png')] },
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const [, init] = fetchMock.mock.calls[2] as unknown as [string, RequestInit];
    expect(((init.body as FormData).get('file') as File).name).toBe('three.png');
  });

  it('rejects oversized and non-JPEG/PNG files before sending any request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/posts/abc/images"
        maxFiles={3}
        existingCount={0}
        onUploaded={vi.fn()}
      />,
    );
    const input = container.querySelector('input[type="file"]')!;
    const oversized = pngFile('huge.png');
    Object.defineProperty(oversized, 'size', { value: 5 * 1024 * 1024 + 1 });

    fireEvent.change(input, { target: { files: [oversized] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'File exceeds the 5 MB size limit.',
    );
    expect(toastMock.error).toHaveBeenCalledWith('File exceeds the 5 MB size limit.');

    fireEvent.change(input, {
      target: { files: [new File(['notes'], 'notes.txt', { type: 'text/plain' })] },
    });

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith('Only JPEG and PNG image files are allowed.'),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('crops each selected photo before uploading the batch sequentially', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ url: '/uploads/example.png' }));
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/posts/abc/images"
        maxFiles={3}
        existingCount={0}
        onUploaded={vi.fn()}
        cropAspect={3 / 2}
      />,
    );
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [pngFile('one.png'), pngFile('two.png')] },
    });

    expect(await screen.findByRole('dialog', { name: 'Crop one.png' })).toBeInTheDocument();
    expect(screen.getByTestId('crop-aspect')).toHaveTextContent('1.5');
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Use cropped photo' }));
    expect(await screen.findByRole('dialog', { name: 'Crop two.png' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use original' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const uploaded = fetchMock.mock.calls.map((call) => {
      const [, init] = call as unknown as [string, RequestInit];
      return ((init.body as FormData).get('file') as File).name;
    });
    expect(uploaded).toEqual(['cropped-one.png', 'two.png']);
    expect(toastMock.success).toHaveBeenCalledWith('2 images uploaded.');
  });

  it('cancels the crop batch without uploading and clears the dropzone selection', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/posts/abc/images"
        maxFiles={3}
        existingCount={0}
        onUploaded={vi.fn()}
        cropAspect={3 / 2}
      />,
    );
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [pngFile('one.png'), pngFile('two.png')] },
    });
    expect(await screen.findByRole('dialog', { name: 'Crop one.png' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel crop' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Remove one.png' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });

  it('disables selection when every allowed image already exists', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(
      <ImageUploadField
        uploadUrl="/api/posts/abc/images"
        maxFiles={5}
        existingCount={5}
        onUploaded={vi.fn()}
      />,
    );

    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(screen.getByText(/all 5 images added/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
  });
});

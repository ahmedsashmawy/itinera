import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ExportItineraryPdfButton,
  itineraryPdfPath,
  pdfFilenameFromDisposition,
} from '../export-itinerary-pdf-button';

const authMock = vi.hoisted(() => ({ redirectToLogin: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => authMock }));
vi.mock('sonner', () => ({ toast: toastMock }));

const itineraryId = '68f000000000000000000002';

function pdfResponse(disposition: string | null): Response {
  const headers = new Headers({ 'content-type': 'application/pdf' });
  if (disposition) headers.set('content-disposition', disposition);
  return new Response(new Blob(['%PDF-1.4'], { type: 'application/pdf' }), { status: 200, headers });
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('pdfFilenameFromDisposition', () => {
  it('reads quoted, bare and RFC 5987 filenames', () => {
    expect(pdfFilenameFromDisposition('attachment; filename="itinerary-1.pdf"', 'x')).toBe(
      'itinerary-1.pdf',
    );
    expect(pdfFilenameFromDisposition('attachment; filename=trip.pdf', 'x')).toBe('trip.pdf');
    expect(
      pdfFilenameFromDisposition(
        "attachment; filename=\"fallback.pdf\"; filename*=UTF-8''Caf%C3%A9%20trip.pdf",
        'x',
      ),
    ).toBe('Café trip.pdf');
  });

  it('falls back to itinerary-<id>.pdf and forces a safe .pdf basename', () => {
    expect(pdfFilenameFromDisposition(null, itineraryId)).toBe(`itinerary-${itineraryId}.pdf`);
    expect(pdfFilenameFromDisposition('attachment', itineraryId)).toBe(`itinerary-${itineraryId}.pdf`);
    expect(pdfFilenameFromDisposition('attachment; filename=""', itineraryId)).toBe(
      `itinerary-${itineraryId}.pdf`,
    );
    expect(pdfFilenameFromDisposition('attachment; filename="../../plan"', 'x')).toBe('plan.pdf');
  });
});

describe('itineraryPdfPath', () => {
  it('adds ?display= only for a valid currency code', () => {
    expect(itineraryPdfPath(itineraryId)).toBe(`/api/itineraries/${itineraryId}/pdf`);
    expect(itineraryPdfPath(itineraryId, 'eur')).toBe(`/api/itineraries/${itineraryId}/pdf?display=EUR`);
    expect(itineraryPdfPath(itineraryId, 'euro')).toBe(`/api/itineraries/${itineraryId}/pdf`);
  });
});

describe('ExportItineraryPdfButton', () => {
  const fetchMock = vi.fn();
  const createObjectURL = vi.fn(() => 'blob:itinerary');
  const revokeObjectURL = vi.fn();
  let clickSpy: ReturnType<typeof vi.spyOn>;
  let downloadedAs: string | null = null;

  beforeEach(() => {
    fetchMock.mockReset();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    authMock.redirectToLogin.mockReset();
    toastMock.success.mockReset();
    toastMock.error.mockReset();
    downloadedAs = null;
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedAs = this.download;
      });
  });

  afterEach(() => {
    cleanup();
    clickSpy.mockRestore();
    vi.unstubAllGlobals();
  });

  it('downloads the PDF with credentials and the server filename', async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => (respond = resolve)));
    render(<ExportItineraryPdfButton itineraryId={itineraryId} displayCurrency="GBP" />);

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));
    expect(await screen.findByRole('button', { name: 'Preparing PDF…' })).toBeDisabled();
    respond(pdfResponse('attachment; filename="itinerary-abc.pdf"'));

    await waitFor(() => expect(downloadedAs).toBe('itinerary-abc.pdf'));
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/itineraries/${itineraryId}/pdf?display=GBP`,
      expect.objectContaining({ credentials: 'include' }),
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(toastMock.success).toHaveBeenCalledWith('Downloaded itinerary-abc.pdf');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Export PDF' })).not.toBeDisabled());
  });

  it('refreshes the session once on 401 and retries', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { error: 'AUTH_REQUIRED', message: 'Sign in.' }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(pdfResponse(null));
    render(<ExportItineraryPdfButton itineraryId={itineraryId} />);

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() => expect(downloadedAs).toBe(`itinerary-${itineraryId}.pdf`));
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(authMock.redirectToLogin).not.toHaveBeenCalled();
  });

  it('sends the user to sign in when the refresh fails', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { error: 'AUTH_REQUIRED', message: 'Sign in.' }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    render(<ExportItineraryPdfButton itineraryId={itineraryId} />);

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() => expect(authMock.redirectToLogin).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('shows the backend error message instead of downloading', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { statusCode: 404, error: 'NOT_FOUND', message: 'Itinerary not found.' }),
    );
    render(<ExportItineraryPdfButton itineraryId={itineraryId} />);

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Itinerary not found.'));
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('explains a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<ExportItineraryPdfButton itineraryId={itineraryId} />);

    fireEvent.click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(
        'The PDF could not be downloaded. Check your connection and try again.',
      ),
    );
  });
});

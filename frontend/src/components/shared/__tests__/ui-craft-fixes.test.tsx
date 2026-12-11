import * as React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { KiboDropzone } from '@/components/kibo/dropzone';
import { KiboImageZoom } from '@/components/kibo/image-zoom';
import { KiboTagsInput } from '@/components/kibo/tags';
import { FormErrorSummary } from '@/components/shared/form-error-summary';
import { QuickSearchBar } from '@/features/home/quick-search-bar';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock('@number-flow/react', () => ({
  default: ({ value }: { value: number }) => <span>{value}</span>,
  NumberFlowGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('next/image', () => ({
  default: ({
    alt,
    src,
    ...rest
  }: React.ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean }) => {
    const imgProps = { ...rest };
    delete imgProps.fill;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt={alt} src={typeof src === 'string' ? src : ''} {...imgProps} />
    );
  },
}));

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }
});

afterEach(() => {
  cleanup();
  pushMock.mockReset();
  vi.restoreAllMocks();
});

function nextMonthIsoPair(): {
  checkInIso: string;
  checkOutIso: string;
  newCheckInLabel: RegExp;
  newCheckOutLabel: RegExp;
} {
  const now = new Date();
  const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const month = now.getMonth() === 11 ? 0 : now.getMonth() + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  const monthStr = pad(month + 1);
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(
    new Date(year, month, 1),
  );
  return {
    checkInIso: `${year}-${monthStr}-10`,
    checkOutIso: `${year}-${monthStr}-14`,
    newCheckInLabel: new RegExp(`${monthName} 20(th)?, ${year}`, 'i'),
    newCheckOutLabel: new RegExp(`${monthName} 24(th)?, ${year}`, 'i'),
  };
}

describe('UI craft & accessibility fixes', () => {
  it('QuickSearchBar clears stale checkOut on range restart and updates stepper live region', async () => {
    const dates = nextMonthIsoPair();
    render(
      <TooltipProvider>
        <QuickSearchBar
          cities={[{ _id: 'cairo', name: 'Cairo', countryCode: 'EG' }]}
          countries={[{ _id: 'EG', name: 'Egypt', currency: 'EGP' }]}
          defaultDepartureDate={dates.checkInIso}
          defaultCheckIn={dates.checkInIso}
          defaultCheckOut={dates.checkOutIso}
        />
      </TooltipProvider>,
    );

    const adultsGroup = screen.getByRole('group', { name: 'Adults' });
    expect(adultsGroup).toHaveAttribute('aria-labelledby', 'home-flight-adults-label');
    fireEvent.click(screen.getByRole('button', { name: 'Increase adults' }));
    expect(screen.getByText('2 adults')).toBeInTheDocument();

    const hotelsTab = screen.getByRole('tab', { name: 'Hotels' });
    fireEvent.mouseDown(hotelsTab, { button: 0 });
    fireEvent.click(hotelsTab);
    const dateButton = await screen.findByRole('button', { name: /Check-in & check-out/i });
    fireEvent.click(dateButton);

    const day20 = await screen.findByRole('button', { name: dates.newCheckInLabel });
    fireEvent.click(day20);

    // Selecting a new start date after the previous check-out clears check-out instead of inverting.
    await waitFor(() => {
      expect(dateButton).toHaveTextContent(/– Check-out/i);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Find stays' }));
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByText('Select both check-in and check-out dates.')).toBeInTheDocument();

    const day24 = await screen.findByRole('button', { name: dates.newCheckOutLabel });
    fireEvent.click(day24);

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Choose check-in and check-out dates' })).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Find stays' }));
    expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/\/hotels\?cityId=cairo/));
  });

  it('KiboDropzone exposes button semantics and appends subsequent file drops up to maxFiles', async () => {
    const onFilesAccepted = vi.fn();
    const { container } = render(
      <KiboDropzone label="Upload property photos" maxFiles={3} onFilesAccepted={onFilesAccepted} />,
    );

    // Named by its visible content (label, then helper) so the name contains the visible text (WCAG 2.5.3).
    const dropButton = screen.getByRole('button', { name: /^Upload property photos\b/ });
    expect(dropButton).toBeInTheDocument();
    // The file input sits outside the button: no nested interactive content.
    expect(dropButton.querySelector('input[type="file"]')).toBeNull();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const first = new File(['aaa'], 'lobby.png', { type: 'image/png', lastModified: 1 });
    const second = new File(['bbb'], 'suite.jpg', { type: 'image/jpeg', lastModified: 2 });

    fireEvent.change(fileInput, { target: { files: [first] } });
    await waitFor(() => expect(onFilesAccepted).toHaveBeenLastCalledWith([first]));

    fireEvent.change(fileInput, { target: { files: [second] } });
    await waitFor(() => expect(onFilesAccepted).toHaveBeenLastCalledWith([first, second]));
  });

  it('KiboTagsInput associates external labels via forwarded id', () => {
    render(
      <div>
        <label htmlFor="story-tags-input">Story tags</label>
        <KiboTagsInput id="story-tags-input" value={['cairo']} onChange={vi.fn()} />
      </div>,
    );

    const input = screen.getByLabelText('Story tags');
    expect(input).toHaveAttribute('id', 'story-tags-input');
  });

  it('KiboImageZoom provides DialogDescription, aria-current thumbnail, and aria-live counter', async () => {
    render(
      <KiboImageZoom
        src="/uploads/room-1.jpg"
        alt="Courtyard suite"
        images={[
          { src: '/uploads/room-1.jpg', alt: 'Courtyard suite' },
          { src: '/uploads/room-2.jpg', alt: 'Terrace view' },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Inspect image: Courtyard suite' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleDescription(/Full-size preview of Courtyard suite/);

    const counter = screen.getByText('1 / 2');
    expect(counter).toHaveAttribute('aria-live', 'polite');

    const thumb1 = screen.getByRole('button', { name: 'View image 1: Courtyard suite' });
    const thumb2 = screen.getByRole('button', { name: 'View image 2: Terrace view' });
    expect(thumb1).toHaveAttribute('aria-current', 'true');
    expect(thumb2).not.toHaveAttribute('aria-current');

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(thumb2).toHaveAttribute('aria-current', 'true');
  });

  it('Alert assigns role="alert" only to destructive alerts by default', () => {
    render(
      <div>
        <Alert variant="warning">
          <AlertTitle>Notice</AlertTitle>
          <AlertDescription>Passive warning</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>Blocking error</AlertDescription>
        </Alert>
      </div>,
    );

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('Blocking error');
  });

  it('FormErrorSummary renders and moves focus only after failed multi-error submit', () => {
    const errors = [
      { fieldId: 'f-name', label: 'Full name' },
      { fieldId: 'f-email', label: 'Email' },
    ];
    const { rerender } = render(<FormErrorSummary errors={errors} submitCount={0} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<FormErrorSummary errors={errors} submitCount={1} />);
    const summary = screen.getByRole('alert');
    expect(summary).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Review Full name' })).toHaveAttribute('href', '#f-name');
    expect(screen.getByRole('link', { name: 'Review Email' })).toHaveAttribute('href', '#f-email');
  });
});

import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Carousel, CarouselContent, CarouselItem } from '@/components/ui/carousel';

const embla = vi.hoisted(() => ({
  api: {
    scrollPrev: vi.fn(),
    scrollNext: vi.fn(),
    canScrollPrev: () => true,
    canScrollNext: () => true,
    selectedScrollSnap: () => 0,
    scrollSnapList: () => [0, 1],
    on: vi.fn(),
    off: vi.fn(),
    scrollTo: vi.fn(),
  },
}));

vi.mock('embla-carousel-react', () => ({
  default: () => [() => null, embla.api],
}));

function renderCarousel() {
  return render(
    <Carousel>
      <CarouselContent>
        <CarouselItem>Slide one</CarouselItem>
      </CarouselContent>
    </Carousel>,
  );
}

beforeEach(() => {
  embla.api.scrollPrev.mockClear();
  embla.api.scrollNext.mockClear();
});

afterEach(cleanup);

describe('Carousel keyboard navigation', () => {
  it('ignores arrow keys originating in text inputs', () => {
    render(
      <Carousel>
        <input aria-label="Slide search" />
        <CarouselContent>
          <CarouselItem>Slide one</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );

    const input = screen.getByLabelText('Slide search');
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    fireEvent.keyDown(input, { key: 'ArrowRight' });

    expect(embla.api.scrollPrev).not.toHaveBeenCalled();
    expect(embla.api.scrollNext).not.toHaveBeenCalled();
  });

  it('ignores arrow keys in contenteditable and slider controls', () => {
    render(
      <Carousel>
        <div contentEditable aria-label="Slide editor" />
        <div role="slider" aria-label="Slide position" aria-valuenow={0} tabIndex={0} />
        <CarouselContent>
          <CarouselItem>Slide one</CarouselItem>
        </CarouselContent>
      </Carousel>,
    );

    fireEvent.keyDown(screen.getByLabelText('Slide editor'), { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByLabelText('Slide position'), { key: 'ArrowRight' });

    expect(embla.api.scrollPrev).not.toHaveBeenCalled();
    expect(embla.api.scrollNext).not.toHaveBeenCalled();
  });

  it('still scrolls when the carousel region itself receives arrow keys', () => {
    renderCarousel();

    fireEvent.keyDown(screen.getByRole('region'), { key: 'ArrowLeft' });
    fireEvent.keyDown(screen.getByRole('region'), { key: 'ArrowRight' });

    expect(embla.api.scrollPrev).toHaveBeenCalledTimes(1);
    expect(embla.api.scrollNext).toHaveBeenCalledTimes(1);
  });
});

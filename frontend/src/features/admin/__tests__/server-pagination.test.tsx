import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServerPagination } from '../server-pagination';
import type { PageMeta } from '@/lib/api/types';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const VALUES = { status: 'dismissed', targetType: 'post' };

function meta(page: number, totalPages: number, total = 25): PageMeta {
  return { page, limit: 10, total, totalPages };
}

function renderPagination(current: PageMeta) {
  return render(
    <ServerPagination meta={current} pathname="/admin/reports" values={VALUES} />,
  );
}

describe('ServerPagination', () => {
  afterEach(() => cleanup());

  it('shows only a total when there is a single page', () => {
    renderPagination(meta(1, 1, 3));

    expect(screen.getByText('3 records total')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('renders a disabled Previous button on the first page', () => {
    renderPagination(meta(1, 3));

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/admin/reports?status=dismissed&targetType=post&page=2',
    );
  });

  it('links both directions in the middle', () => {
    renderPagination(meta(2, 3));

    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/admin/reports?status=dismissed&targetType=post',
    );
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/admin/reports?status=dismissed&targetType=post&page=3',
    );
  });

  it('renders a disabled Next button on the last page', () => {
    renderPagination(meta(3, 3));

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/admin/reports?status=dismissed&targetType=post&page=2',
    );
  });
});

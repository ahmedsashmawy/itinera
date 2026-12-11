import { cleanup, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PersonalPosts } from '../personal-posts';
import type { PersonalPost } from '../authoring-types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('../delete-post-button', () => ({ DeletePostButton: () => null }));

function post(overrides: Partial<PersonalPost>): PersonalPost {
  return {
    id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    title: 'Cairo at dawn',
    status: 'published',
    createdAt: '2026-12-01T09:00:00.000Z',
    likeCount: 0,
    commentCount: 0,
    ...overrides,
  };
}

function renderPosts(rows: PersonalPost[]) {
  return render(
    <PersonalPosts
      posts={{ data: rows, meta: { page: 1, limit: 10, total: rows.length, totalPages: 1 } }}
    />,
  );
}

describe('PersonalPosts (BLG-03, GEN-10)', () => {
  afterEach(cleanup);

  it('links a visible published post to its public page', () => {
    renderPosts([post({})]);

    expect(screen.getByRole('link', { name: 'Cairo at dawn' })).toHaveAttribute(
      'href',
      '/blog/aaaaaaaaaaaaaaaaaaaaaaaa',
    );
    expect(screen.queryByText('Hidden by a moderator')).not.toBeInTheDocument();
  });

  it('flags a hidden post and opens it in the editor, where its author can still see it', () => {
    renderPosts([post({ isHidden: true })]);

    expect(screen.getByText('Hidden by a moderator')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cairo at dawn' })).toHaveAttribute(
      'href',
      '/blog/aaaaaaaaaaaaaaaaaaaaaaaa/edit',
    );
  });
});

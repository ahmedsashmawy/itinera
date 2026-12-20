import * as React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KiboTagsInput } from '@/components/kibo/tags';

afterEach(cleanup);

describe('KiboTagsInput suggestions', () => {
  it('shows up to six normalized suggestions, excluding selected tags and duplicates', () => {
    render(
      <KiboTagsInput
        value={['food']}
        onChange={vi.fn()}
        suggestions={['travel', 'Travel', 'city', 'food', 'sea', 'sun', 'desert', 'museum', 'art']}
      />,
    );

    const group = screen.getByRole('group', { name: 'Suggested tags' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons).toHaveLength(6);
    expect(within(group).getAllByRole('button', { name: /travel/i })).toHaveLength(1);
    expect(within(group).queryByRole('button', { name: /food/i })).toBeNull();
    expect(within(group).queryByRole('button', { name: /art/i })).toBeNull();
  });

  it('adds a suggestion through the existing normalization and cap rules', () => {
    const onChange = vi.fn();
    render(
      <KiboTagsInput
        value={['city']}
        onChange={onChange}
        suggestions={['#Travel', 'museum']}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /travel/i }));
    expect(onChange).toHaveBeenCalledWith(['city', 'travel']);
  });

  it('keeps free-text entry working and renders added chips in a controlled wrapper', () => {
    function Harness() {
      const [tags, setTags] = React.useState<string[]>([]);
      return <KiboTagsInput value={tags} onChange={setTags} suggestions={['travel']} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /travel/i }));
    expect(screen.getByRole('button', { name: 'Remove tag travel' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Suggested tags' })).toBeNull();

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Road Trip' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Remove tag road trip' })).toBeInTheDocument();
  });

  it('hides suggestions when disabled or when the tag cap is reached', () => {
    const { rerender } = render(
      <KiboTagsInput value={['a', 'b']} onChange={vi.fn()} maxTags={2} suggestions={['c']} />,
    );
    expect(screen.queryByRole('group', { name: 'Suggested tags' })).toBeNull();

    rerender(<KiboTagsInput value={[]} onChange={vi.fn()} disabled suggestions={['c']} />);
    expect(screen.queryByRole('group', { name: 'Suggested tags' })).toBeNull();
  });
});

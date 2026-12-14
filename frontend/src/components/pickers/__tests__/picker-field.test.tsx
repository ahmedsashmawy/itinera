import * as React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { PickerField } from '../picker-field';

describe('PickerField', () => {
  it('exposes the invalid state and its error description to assistive tech', () => {
    render(<PickerField label="From" value="Cairo" invalid describedBy="from-error" />);

    const trigger = screen.getByRole('button', { name: /from/i });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger).toHaveAttribute('data-invalid', 'true');
    expect(trigger).toHaveAttribute('aria-describedby', 'from-error');
  });

  it('omits invalid semantics when the field is valid', () => {
    render(<PickerField label="To" placeholder="City or airport" />);

    const trigger = screen.getByRole('button', { name: /to/i });
    expect(trigger).not.toHaveAttribute('aria-invalid');
    expect(trigger).not.toHaveAttribute('data-invalid');
  });
});

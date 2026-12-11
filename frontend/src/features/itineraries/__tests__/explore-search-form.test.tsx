import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExploreSearchForm } from '../components/explore-search-form';

const navMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navMock.push }),
}));
// The reference pickers fetch their options; a plain stub keeps these tests about errors.
vi.mock('@/components/shared/reference-selects', () => ({
  CountrySelect: () => null,
  CitySelect: () => null,
}));

function renderForm(durationError?: string) {
  return render(
    <ExploreSearchForm
      initial={{ page: 1 }}
      countries={[]}
      cities={[]}
      durationError={durationError}
    />,
  );
}

describe('GEN-02: explore search shows validation errors next to each field', () => {
  beforeEach(() => navMock.push.mockReset());
  afterEach(cleanup);

  it('puts an invalid Min days message under Min days, with aria-invalid', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Min days'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search itineraries' }));

    expect(screen.getByLabelText('Min days')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Min days')).toHaveAttribute(
      'aria-describedby',
      'explore-min-days-error',
    );
    expect(screen.getByText('Enter whole day counts between 1 and 60.')).toHaveAttribute(
      'id',
      'explore-min-days-error',
    );
    expect(screen.getByLabelText('Max days')).not.toHaveAttribute('aria-invalid');
    expect(navMock.push).not.toHaveBeenCalled();
  });

  it('puts an invalid Max days message under Max days, with aria-invalid', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Max days'), { target: { value: '61' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search itineraries' }));

    expect(screen.getByLabelText('Max days')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Max days')).toHaveAttribute(
      'aria-describedby',
      'explore-max-days-error',
    );
    expect(screen.getByText('Enter whole day counts between 1 and 60.')).toHaveAttribute(
      'id',
      'explore-max-days-error',
    );
    expect(screen.getByLabelText('Min days')).not.toHaveAttribute('aria-invalid');
    expect(navMock.push).not.toHaveBeenCalled();
  });

  it('puts the min > max message under Max days, not on Min days', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Min days'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Max days'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search itineraries' }));

    expect(screen.getByLabelText('Max days')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Max days must be at least Min days.')).toHaveAttribute(
      'id',
      'explore-max-days-error',
    );
    expect(screen.getByLabelText('Min days')).not.toHaveAttribute('aria-invalid');
    expect(navMock.push).not.toHaveBeenCalled();
  });

  it('shows the duration error seeded from the URL under Max days', () => {
    renderForm('Minimum days must be less than or equal to maximum days.');

    expect(screen.getByLabelText('Max days')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Max days')).toHaveAttribute(
      'aria-describedby',
      'explore-max-days-error',
    );
  });

  it('clears a field error as soon as that field is edited', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Min days'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search itineraries' }));
    expect(screen.getByText('Enter whole day counts between 1 and 60.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Min days'), { target: { value: '3' } });

    expect(
      screen.queryByText('Enter whole day counts between 1 and 60.'),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText('Min days')).not.toHaveAttribute('aria-invalid');
  });

  it('still navigates with canonical params when the range is valid', () => {
    renderForm();

    fireEvent.change(screen.getByLabelText('Min days'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Max days'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search itineraries' }));

    expect(navMock.push).toHaveBeenCalledWith('/itineraries/explore?minDays=2&maxDays=5');
  });
});

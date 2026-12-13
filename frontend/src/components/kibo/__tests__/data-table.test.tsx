import * as React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import type { ColumnDef } from '@tanstack/react-table';
import { KiboDataTable } from '@/components/kibo/data-table';

interface Place {
  name: string;
  score: number;
}

const columns: ColumnDef<Place>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'score', header: 'Score' },
];

const data: Place[] = [
  { name: 'Cairo', score: 3 },
  { name: 'Alexandria', score: 1 },
  { name: 'Giza', score: 2 },
];

function firstColumnValues(): (string | null)[] {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? null);
}

afterEach(cleanup);

describe('KiboDataTable sorting', () => {
  it('exposes sortable headers as buttons with aria-sort and cycles asc/desc', () => {
    render(<KiboDataTable columns={columns} data={data} />);

    const nameHeader = screen.getByRole('columnheader', { name: /Name/i });
    expect(nameHeader).toHaveAttribute('aria-sort', 'none');
    const sortButton = within(nameHeader).getByRole('button');
    expect(sortButton).toHaveAttribute('type', 'button');
    expect(firstColumnValues()).toEqual(['Cairo', 'Alexandria', 'Giza']);

    fireEvent.click(sortButton);
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(firstColumnValues()).toEqual(['Alexandria', 'Cairo', 'Giza']);

    fireEvent.click(sortButton);
    expect(nameHeader).toHaveAttribute('aria-sort', 'descending');
    expect(firstColumnValues()).toEqual(['Giza', 'Cairo', 'Alexandria']);
  });

  it('keeps sortable header buttons keyboard-focusable', () => {
    render(<KiboDataTable columns={columns} data={data} />);

    const sortButton = within(
      screen.getByRole('columnheader', { name: /Score/i }),
    ).getByRole('button');
    sortButton.focus();
    expect(sortButton).toHaveFocus();

    fireEvent.click(sortButton);
    expect(screen.getByRole('columnheader', { name: /Score/i })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(firstColumnValues()).toEqual(['Cairo', 'Giza', 'Alexandria']);
  });

  it('does not make sorting-disabled columns sortable', () => {
    const columnsWithDisabledSort: ColumnDef<Place>[] = [
      { accessorKey: 'name', header: 'Name', enableSorting: false },
      { accessorKey: 'score', header: 'Score' },
    ];
    render(<KiboDataTable columns={columnsWithDisabledSort} data={data} />);

    const nameHeader = screen.getByRole('columnheader', { name: /Name/i });
    expect(nameHeader).not.toHaveAttribute('aria-sort');
    expect(within(nameHeader).queryByRole('button')).not.toBeInTheDocument();
  });
});

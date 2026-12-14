'use client';

import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  Check as CheckIcon,
  Columns3 as ColumnsIcon,
  Download as DownloadIcon,
} from 'lucide-react';
import { DropdownMenu as DropdownMenuPrimitive } from 'radix-ui';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/shared/empty-state';
import { cn } from '@/lib/utils';

/** Local wrapper: the shared dropdown-menu module does not expose a checkbox item. */
const DropdownMenuCheckboxItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <DropdownMenuPrimitive.CheckboxItem
    ref={ref}
    checked={checked}
    className={cn(
      'relative flex cursor-pointer select-none items-center gap-2 rounded-md py-2 pr-2.5 pl-8 text-sm outline-none transition-colors focus:bg-secondary focus:text-secondary-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex size-4 items-center justify-center">
      <DropdownMenuPrimitive.ItemIndicator>
        <CheckIcon aria-hidden="true" className="size-3.5" />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.CheckboxItem>
));
DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem';

/** RFC 4180: quote fields containing comma, quote, CR or LF; double embedded quotes. */
function escapeCsvValue(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export interface KiboDataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  emptyTitle?: string;
  emptyDescription?: string;
  /** Server-paginated tables must disable client sorting, which only reorders the page. */
  sortable?: boolean;
  /** Show a compact Columns menu for toggling hideable leaf columns. */
  enableColumnVisibility?: boolean;
  /** Show a compact Export CSV button for the current visible columns and rows. */
  exportCsv?: { filename: string };
  /** Controlled row selection state. */
  rowSelection?: RowSelectionState;
  /** Controlled row selection change handler. */
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
}

export function KiboDataTable<TData, TValue>({
  columns,
  data,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'No records matched the current filters.',
  sortable = true,
  enableColumnVisibility = false,
  exportCsv,
  rowSelection,
  onRowSelectionChange,
}: KiboDataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8 API
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      ...(enableColumnVisibility ? { columnVisibility } : {}),
      ...(rowSelection ? { rowSelection } : {}),
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange,
    enableSorting: sortable,
    enableRowSelection: Boolean(rowSelection || onRowSelectionChange),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const handleExportCsv = () => {
    if (!exportCsv) return;

    const visibleColumns = table.getVisibleLeafColumns();
    const header = visibleColumns
      .map((column) =>
        escapeCsvValue(
          typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id,
        ),
      )
      .join(',');
    const rows = table.getRowModel().rows.map((row) =>
      visibleColumns
        .map((column) => {
          const value = row.getValue(column.id);
          return escapeCsvValue(value == null ? '' : String(value));
        })
        .join(','),
    );
    const csv = [header, ...rows].join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportCsv.filename.endsWith('.csv')
      ? exportCsv.filename
      : `${exportCsv.filename}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const showToolbar = enableColumnVisibility || Boolean(exportCsv);

  const tableContent = (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => {
              const canSort = header.column.getCanSort();
              const sorted = header.column.getIsSorted();
              const ariaSort =
                sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none';
              const headerContent = header.isPlaceholder
                ? null
                : flexRender(header.column.columnDef.header, header.getContext());

              return (
                <TableHead key={header.id} aria-sort={canSort ? ariaSort : undefined}>
                  {canSort && !header.isPlaceholder ? (
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className="-mx-2 inline-flex min-h-11 items-center gap-1 rounded-xs px-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {headerContent}
                      <span aria-hidden="true" className="text-muted-foreground">
                        {sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'}
                      </span>
                    </button>
                  ) : (
                    headerContent
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  if (!showToolbar) {
    return tableContent;
  }

  return (
    <>
      <div className="flex items-center justify-end gap-2 border-b border-border bg-surface-subtle/40 px-4 py-2.5">
        {enableColumnVisibility && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="min-h-9">
                <ColumnsIcon aria-hidden="true" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllLeafColumns()
                .filter((column) => column.getCanHide())
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(Boolean(value))}
                  >
                    {typeof column.columnDef.header === 'string'
                      ? column.columnDef.header
                      : column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {exportCsv && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-9"
            onClick={handleExportCsv}
          >
            <DownloadIcon aria-hidden="true" />
            Export CSV
          </Button>
        )}
      </div>
      {tableContent}
    </>
  );
}

import { useEffect, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';

export interface ServerPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  pageSize?: number;
  emptyMessage?: string;
  onRowClick?: (row: TData) => void;
  serverPagination?: ServerPaginationProps;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  pageSize = 15,
  emptyMessage = 'Không có dữ liệu phù hợp.',
  onRowClick,
  serverPagination,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const isServerPaginated = Boolean(serverPagination);

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      ...(serverPagination
        ? {
            pagination: {
              pageIndex: Math.max(0, serverPagination.page - 1),
              pageSize: serverPagination.pageSize,
            },
          }
        : {}),
    },
    onSortingChange: setSorting,
    autoResetPageIndex: false,
    manualPagination: isServerPaginated,
    pageCount: serverPagination ? serverPagination.totalPages : undefined,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(isServerPaginated ? {} : { getPaginationRowModel: getPaginationRowModel() }),
    initialState: isServerPaginated
      ? undefined
      : {
          pagination: { pageSize },
        },
  });

  const clientPageCount = table.getPageCount();
  const clientPageIndex = table.getState().pagination.pageIndex;

  useEffect(() => {
    if (isServerPaginated) return;
    if (clientPageCount > 0 && clientPageIndex >= clientPageCount) {
      table.setPageIndex(clientPageCount - 1);
    } else if (clientPageCount === 0 && clientPageIndex !== 0) {
      table.setPageIndex(0);
    }
  }, [isServerPaginated, clientPageCount, clientPageIndex, table]);

  const currentPage = serverPagination ? serverPagination.page : clientPageIndex + 1;
  const totalPages = serverPagination ? serverPagination.totalPages : clientPageCount;
  const totalRecords = serverPagination ? serverPagination.total : data.length;
  const canPrevious = serverPagination ? serverPagination.page > 1 : table.getCanPreviousPage();
  const canNext = serverPagination
    ? serverPagination.page < serverPagination.totalPages
    : table.getCanNextPage();
  const handlePrevious = () => {
    if (serverPagination) {
      serverPagination.onPageChange(Math.max(1, serverPagination.page - 1));
    } else {
      table.previousPage();
    }
  };
  const handleNext = () => {
    if (serverPagination) {
      serverPagination.onPageChange(Math.min(serverPagination.totalPages, serverPagination.page + 1));
    } else {
      table.nextPage();
    }
  };
  const showPagination = isServerPaginated ? totalRecords > 0 : totalPages > 1;

  return (
    <div className="space-y-3">
      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 hover:text-slate-900"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => onRowClick?.(row.original)}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {showPagination && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div>
            Hiển thị trang {currentPage} / {totalPages} ({totalRecords} bản ghi)
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevious}
                disabled={!canPrevious}
              >
                <ChevronLeft className="h-4 w-4" />
                Trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNext}
                disabled={!canNext}
              >
                Sau
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

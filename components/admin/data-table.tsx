"use client";

import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The one table every admin screen uses (menu, orders, staff…):
 * search across columns, click-to-sort headers, and pages.
 * Built on TanStack Table v9; we only supply markup and styles.
 */
export const tableFeaturesDef = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
});

export type Features = typeof tableFeaturesDef;
export const columnHelperFor = <T extends RowData>() => createColumnHelper<Features, T>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Columns<T extends RowData> = ColumnDef<Features, T, any>[];

export function DataTable<T extends RowData>({
  columns,
  data,
  search,
  pageSize = 15,
  onRowClick,
  rowClassName,
  empty = "Nothing here yet",
}: {
  columns: Columns<T>;
  data: T[];
  search?: string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  empty?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });

  const table = useTable({
    features: tableFeaturesDef,
    columns,
    data,
    state: { sorting, pagination, globalFilter: search ?? "" },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    globalFilterFn: "includesString",
  });

  const rows = table.getRowModel().rows;
  const total = table.getFilteredRowModel().rows.length;
  const { pageIndex } = table.state.pagination;
  const from = total === 0 ? 0 : pageIndex * pageSize + 1;
  const to = Math.min(total, (pageIndex + 1) * pageSize);

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line bg-raised/40 text-xs text-muted">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const dir = header.column.getIsSorted();
                  return (
                    <th key={header.id} className="px-4 py-3 font-medium">
                      {header.isPlaceholder ? null : canSort ? (
                        <button onClick={header.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 hover:text-fg">
                          <table.FlexRender header={header} />
                          <span aria-hidden className="text-[10px]">{dir === "asc" ? "▲" : dir === "desc" ? "▼" : "↕"}</span>
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-14 text-center text-muted">
                  {search ? `No results for “${search}”` : empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(onRowClick && "cursor-pointer hover:bg-fg/[0.03]", rowClassName?.(row.original))}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted">
        <span>
          {from}–{to} of {total}
        </span>
        <div className="flex gap-1.5">
          <button disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} className="h-8 rounded-md border border-line px-3 hover:border-fg/40 disabled:opacity-40">
            Previous
          </button>
          <button disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} className="h-8 rounded-md border border-line px-3 hover:border-fg/40 disabled:opacity-40">
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

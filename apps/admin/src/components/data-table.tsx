'use client';

import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

import { exportRowsToCsv } from '@/lib/csv';

export interface DataColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  csvValue?: (row: T) => unknown;
  align?: 'left' | 'right';
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = 'Search…',
  searchFilter,
  filtersSlot,
  emptyTitle = 'No matching results',
  emptyDescription = 'Try clearing your search or choosing another filter.',
  csvFilename,
  onRowClick,
  pageSize = 10,
}: {
  rows: T[];
  columns: DataColumn<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  filtersSlot?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  csvFilename?: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchFilter) return rows;
    return rows.filter((r) => searchFilter(r, q));
  }, [rows, query, searchFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleExport = () => {
    if (!csvFilename) return;
    const csvCols = columns.filter((c) => c.csvValue).map((c) => ({ key: c.key, label: c.label }));
    const csvRows = filtered.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const c of columns) {
        if (c.csvValue) obj[c.key] = c.csvValue(row);
      }
      return obj;
    });
    exportRowsToCsv(csvFilename, csvCols, csvRows);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar outside table card — crisp Airbnb style */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
          {searchFilter ? (
            <div className="relative w-full sm:w-[290px]">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text)' }}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="search-pill w-full rounded-full pl-10 pr-4 py-2.5 text-[13px] outline-none"
                style={{ color: 'var(--text)' }}
              />
            </div>
          ) : null}
          {filtersSlot}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--sub)' }}>
            {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
          </span>
          {csvFilename ? (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{
                backgroundColor: 'var(--elevated)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text)',
              }}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          ) : null}
        </div>
      </div>

      {/* Hairline table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 pr-4 text-[12px] font-medium whitespace-nowrap ${col.align === 'right' ? 'text-right pl-4 pr-0' : ''}`}
                  style={{ color: 'var(--sub)' }}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-16 text-center">
                  <div className="text-[15px] font-semibold">{emptyTitle}</div>
                  <div className="text-xs mt-1" style={{ color: 'var(--sub)' }}>
                    {emptyDescription}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={onRowClick ? 'cursor-pointer transition-colors hover:bg-[var(--surface)]' : 'transition-colors hover:bg-[var(--surface)]'}
                  style={{ borderBottom: '1px solid var(--sep)' }}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-4 pr-4 text-sm align-middle ${col.align === 'right' ? 'text-right pl-4 pr-0' : ''}`}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs pt-2" style={{ color: 'var(--sub)' }}>
          <span className="tabular-nums">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
              style={{ border: '1px solid var(--border)' }}>
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-35"
              style={{ border: '1px solid var(--border)' }}>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

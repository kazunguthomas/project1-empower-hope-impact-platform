import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface Column<T> {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  loading?: boolean;
  pageSize?: number;
}

export function DataTable<T extends { id: string }>({
  data, columns, onRowClick, emptyMessage = 'No data available', loading = false, pageSize = 25,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);

  const sortedData = [...data];
  if (sortKey) {
    const col = columns.find((c) => c.key === sortKey);
    if (col?.sortValue) {
      sortedData.sort((a, b) => {
        const av = col.sortValue!(a) ?? ''; const bv = col.sortValue!(b) ?? '';
        if (av < bv) return sortDir === 'asc' ? -1 : 1;
        if (av > bv) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }
  }

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  };

  if (loading) {
    return <div className="card p-6"><div className="animate-pulse space-y-3"><div className="h-4 bg-earth-100 rounded w-1/4" /><div className="h-10 bg-earth-100 rounded" /><div className="h-10 bg-earth-100 rounded" /><div className="h-10 bg-earth-100 rounded" /></div></div>;
  }

  if (data.length === 0) {
    return <div className="card p-12 text-center"><p className="text-earth-400">{emptyMessage}</p></div>;
  }

  const totalPages = Math.ceil(sortedData.length / pageSize);
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const paginatedData = sortedData.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-earth-50 border-b border-earth-100">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-3 table-header">
                  {col.sortable ? (
                    <button onClick={() => handleSort(col.key)} className="flex items-center gap-1 hover:text-earth-700 transition-colors">
                      {col.label}
                      {sortKey === col.key && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                    </button>
                  ) : col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-earth-100">
            {paginatedData.map((row) => (
              <tr key={row.id} onClick={() => onRowClick?.(row)} className={`hover:bg-earth-50 transition-colors ${onRowClick ? 'cursor-pointer' : ''}`}>
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-sm text-earth-700">
                    {col.render ? col.render(row) : (row as Record<string, unknown>)[col.key] as ReactNode}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-earth-100 text-sm">
          <span className="text-earth-500">Showing {safePage * pageSize + 1}–{Math.min(safePage * pageSize + pageSize, sortedData.length)} of {sortedData.length}</span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(safePage - 1)} disabled={safePage === 0} className="p-1.5 rounded-lg hover:bg-earth-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronLeft className="w-4 h-4" /></button>
            <span className="px-2 text-earth-600 font-medium">{safePage + 1} / {totalPages}</span>
            <button onClick={() => setPage(safePage + 1)} disabled={safePage >= totalPages - 1} className="p-1.5 rounded-lg hover:bg-earth-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

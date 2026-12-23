import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type { MovementType, StockMovement } from '../types';
import { downloadTextFile, escapeCsvCell, formatDateTime } from '../utils/format';

interface MovementsViewProps {
  movements: StockMovement[];
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const MOVEMENT_FILTERS: Array<'All' | MovementType> = [
  'All',
  'Sale',
  'Restock',
  'Return',
  'Damage',
  'Audit',
  'Void Restore',
];

export function MovementsView({ movements, onNotify }: MovementsViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | MovementType>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return movements
      .filter((m) => (typeFilter === 'All' ? true : m.type === typeFilter))
      .filter((m) => {
        if (!q) return true;
        return (
          m.productName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.reference.toLowerCase().includes(q) ||
          m.note.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [movements, query, typeFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'SKU',
      'Product',
      'Type',
      'Change',
      'Previous Stock',
      'New Stock',
      'Reference',
      'Note',
    ];
    const rows = filtered.map((m) => [
      formatDateTime(m.createdAt),
      m.sku,
      m.productName,
      m.type,
      m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta,
      m.previousStock,
      m.newStock,
      m.reference,
      m.note,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    downloadTextFile(
      `stock-movements-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv',
    );
    onNotify(`Exported ${filtered.length} stock movements to CSV.`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E6EC] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search SKU, product, reference, or note"
              className="w-full rounded-md border border-[#CBD5E1] py-1.5 pl-9 pr-8 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | MovementType)}
            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#334155] focus:border-[#0F766E] focus:outline-none"
            aria-label="Filter by movement type"
          >
            {MOVEMENT_FILTERS.map((t) => (
              <option key={t} value={t}>
                {t === 'All' ? 'All Movement Types' : t}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No stock movements logged</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Sales, restocks, returns, damage entries, and voided bill restores appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Date & Time</th>
                  <th className="py-2.5 px-3 font-medium">Product</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-3 text-right font-medium">Change</th>
                  <th className="py-2.5 px-3 text-right font-medium">Balance</th>
                  <th className="py-2.5 px-3 font-medium">Reference</th>
                  <th className="py-2.5 pl-3 pr-5 font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 pl-5 pr-3 text-[#475569] whitespace-nowrap">
                      {formatDateTime(m.createdAt)}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#0F172A]">{m.productName}</div>
                      <div className="font-mono text-[11px] text-[#64748B]">{m.sku}</div>
                    </td>
                    <td className="py-3 px-3 text-[#334155] whitespace-nowrap">{m.type}</td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        m.quantityDelta > 0
                          ? 'text-[#15803D]'
                          : m.quantityDelta < 0
                            ? 'text-[#B91C1C]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                      {m.previousStock} → {m.newStock}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#475569] whitespace-nowrap">
                      {m.reference}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-[#64748B]">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Pencil, Search, Trash2, X } from 'lucide-react';
import type { Product, ShopSettings, StockStatus } from '../types';
import {
  calculateMarginPercent,
  downloadTextFile,
  escapeCsvCell,
  formatCompactNumber,
  formatMoney,
  getStockStatus,
} from '../utils/format';

interface InventoryViewProps {
  products: Product[];
  settings: ShopSettings;
  onEditProduct: (product: Product) => void;
  onAdjustStock: (product: Product) => void;
  onRequestDelete: (product: Product) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type SortField = 'name' | 'sku' | 'stock' | 'sellingPrice' | 'costPrice';

const STOCK_FILTERS: Array<'All' | StockStatus> = ['All', 'In Stock', 'Low Stock', 'Out of Stock'];

export function InventoryView({
  products,
  settings,
  onEditProduct,
  onAdjustStock,
  onRequestDelete,
  onNotify,
}: InventoryViewProps) {
  const c = settings.currencySymbol;
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StockStatus>('All');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => (categoryFilter === 'All' ? true : p.category === categoryFilter))
      .filter((p) => (statusFilter === 'All' ? true : getStockStatus(p) === statusFilter))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.supplier.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'name' || sortField === 'sku') {
          cmp = a[sortField].localeCompare(b[sortField]);
        } else {
          cmp = a[sortField] - b[sortField];
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [products, query, categoryFilter, statusFilter, sortField, sortDir]);

  const summary = useMemo(() => {
    return {
      totalSkus: filtered.length,
      totalUnits: filtered.reduce((acc, p) => acc + Math.max(0, p.stock), 0),
      retailValue: filtered.reduce((acc, p) => acc + p.sellingPrice * Math.max(0, p.stock), 0),
      costValue: filtered.reduce((acc, p) => acc + p.costPrice * Math.max(0, p.stock), 0),
    };
  }, [filtered]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'SKU',
      'Barcode',
      'Name',
      'Category',
      'Supplier',
      'Unit',
      'Cost Price',
      'Selling Price',
      'Tax %',
      'Stock',
      'Reorder Level',
      'Status',
    ];
    const rows = filtered.map((p) => [
      p.sku,
      p.barcode,
      p.name,
      p.category,
      p.supplier,
      p.unit,
      p.costPrice.toFixed(2),
      p.sellingPrice.toFixed(2),
      p.taxRate,
      p.stock,
      p.reorderLevel,
      getStockStatus(p),
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    downloadTextFile(`inventory-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    onNotify(`Exported ${filtered.length} inventory items to CSV.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E6EC] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, SKU, barcode, or supplier"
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

          <div className="flex items-center rounded-md border border-[#E2E6EC] bg-[#F4F5F7] p-0.5">
            {STOCK_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-[#0F172A]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#334155] focus:border-[#0F766E] focus:outline-none"
            aria-label="Filter by category"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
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

      {/* Inline summary */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-1 text-xs text-[#475569]">
        <span>
          <strong className="font-mono text-[#0F172A] tabular-nums">{summary.totalSkus}</strong> SKUs
        </span>
        <span aria-hidden="true">·</span>
        <span>
          <strong className="font-mono text-[#0F172A] tabular-nums">
            {formatCompactNumber(summary.totalUnits)}
          </strong>{' '}
          units on hand
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Cost Value:{' '}
          <strong className="font-mono text-[#0F172A] tabular-nums">
            {formatMoney(summary.costValue, c)}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Retail Value:{' '}
          <strong className="font-mono text-[#0F172A] tabular-nums">
            {formatMoney(summary.retailValue, c)}
          </strong>
        </span>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No inventory items found</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try adjusting your filters or click Add Product to create a new SKU.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('sku')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                    >
                      SKU <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                    >
                      Product <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium">Category</th>
                  <th className="py-2.5 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('costPrice')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                    >
                      Cost <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('sellingPrice')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                    >
                      Price <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right font-medium">Margin</th>
                  <th className="py-2.5 px-3 text-right font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('stock')}
                      className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer"
                    >
                      Stock <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {filtered.map((product) => {
                  const status = getStockStatus(product);
                  const margin = calculateMarginPercent(product.costPrice, product.sellingPrice);
                  return (
                    <tr key={product.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pl-5 pr-3 font-mono font-medium text-[#0F172A] whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#0F172A]">{product.name}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {product.supplier || 'No supplier'} · Tax {product.taxRate}%
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#475569] whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                        {formatMoney(product.costPrice, c)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-medium tabular-nums text-[#0F172A]">
                        {formatMoney(product.sellingPrice, c)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                        {margin.toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                        {product.stock} {product.unit}
                      </td>
                      <td
                        className={`py-3 px-3 font-medium whitespace-nowrap ${
                          status === 'In Stock'
                            ? 'text-[#15803D]'
                            : status === 'Low Stock'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {status}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onAdjustStock(product)}
                            className="font-medium text-[#0F766E] hover:underline cursor-pointer"
                          >
                            Adjust
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                            aria-label={`Edit ${product.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(product)}
                            className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                            aria-label={`Delete ${product.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

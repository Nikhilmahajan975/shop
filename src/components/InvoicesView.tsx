import { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type { Invoice, InvoiceStatus, ShopSettings } from '../types';
import { downloadTextFile, escapeCsvCell, formatDateTime, formatMoney } from '../utils/format';

interface InvoicesViewProps {
  invoices: Invoice[];
  settings: ShopSettings;
  onOpenInvoice: (invoice: Invoice) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const STATUS_FILTERS: Array<'All' | InvoiceStatus> = ['All', 'Paid', 'Pending', 'Void'];

export function InvoicesView({
  invoices,
  settings,
  onOpenInvoice,
  onNotify,
}: InvoicesViewProps) {
  const c = settings.currencySymbol;
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InvoiceStatus>('All');
  const [paymentFilter, setPaymentFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices
      .filter((inv) => (statusFilter === 'All' ? true : inv.status === statusFilter))
      .filter((inv) => (paymentFilter === 'All' ? true : inv.paymentMethod === paymentFilter))
      .filter((inv) => {
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.customerPhone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [invoices, query, statusFilter, paymentFilter]);

  const summary = useMemo(() => {
    const active = filtered.filter((i) => i.status !== 'Void');
    return {
      count: filtered.length,
      totalSales: active.reduce((acc, i) => acc + i.grandTotal, 0),
      pending: active
        .filter((i) => i.status === 'Pending')
        .reduce((acc, i) => acc + (i.grandTotal - i.amountPaid), 0),
    };
  }, [filtered]);

  const handleExportCsv = () => {
    const headers = [
      'Invoice Number',
      'Date',
      'Customer',
      'Phone',
      'Items Count',
      'Subtotal',
      'Discount',
      'Tax',
      'Grand Total',
      'Payment Method',
      'Status',
    ];
    const rows = filtered.map((inv) => [
      inv.invoiceNumber,
      formatDateTime(inv.createdAt),
      inv.customerName,
      inv.customerPhone,
      inv.items.reduce((acc, i) => acc + i.quantity, 0),
      inv.subtotal.toFixed(2),
      (inv.itemDiscounts + inv.billDiscountAmount).toFixed(2),
      inv.taxTotal.toFixed(2),
      inv.grandTotal.toFixed(2),
      inv.paymentMethod,
      inv.status,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    downloadTextFile(`invoices-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
    onNotify(`Exported ${filtered.length} invoices to CSV.`, 'success');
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
              placeholder="Search invoice # or customer"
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
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#334155] focus:border-[#0F766E] focus:outline-none"
            aria-label="Filter by payment method"
          >
            <option value="All">All Payments</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
            <option value="UPI">UPI</option>
            <option value="Credit">Credit</option>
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
          Showing <strong className="font-mono text-[#0F172A] tabular-nums">{summary.count}</strong> invoices
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Net Billed:{' '}
          <strong className="font-mono text-[#0F172A] tabular-nums">
            {formatMoney(summary.totalSales, c)}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Pending:{' '}
          <strong className="font-mono text-[#B45309] tabular-nums">
            {formatMoney(summary.pending, c)}
          </strong>
        </span>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No invoices match your filter</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Adjust search or payment filters, or generate a new bill from the Billing view.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Invoice #</th>
                  <th className="py-2.5 px-3 font-medium">Date & Time</th>
                  <th className="py-2.5 px-3 font-medium">Customer</th>
                  <th className="py-2.5 px-3 text-right font-medium">Items</th>
                  <th className="py-2.5 px-3 text-right font-medium">Tax</th>
                  <th className="py-2.5 px-3 text-right font-medium">Discount</th>
                  <th className="py-2.5 px-3 text-right font-medium">Total</th>
                  <th className="py-2.5 px-3 font-medium">Payment</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 pl-3 pr-5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {filtered.map((inv) => {
                  const totalUnits = inv.items.reduce((a, b) => a + b.quantity, 0);
                  const totalDisc = inv.itemDiscounts + inv.billDiscountAmount;
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onOpenInvoice(inv)}
                      className="cursor-pointer hover:bg-[#F8FAFC]"
                    >
                      <td className="py-3 pl-5 pr-3 font-mono font-medium text-[#0F172A]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-3 text-[#475569] whitespace-nowrap">
                        {formatDateTime(inv.createdAt)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#0F172A]">{inv.customerName}</div>
                        {inv.customerPhone && (
                          <div className="text-[11px] text-[#64748B]">{inv.customerPhone}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {totalUnits}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                        {formatMoney(inv.taxTotal, c)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#475569]">
                        {totalDisc > 0 ? `-${formatMoney(totalDisc, c)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                        {formatMoney(inv.grandTotal, c)}
                      </td>
                      <td className="py-3 px-3 text-[#334155]">{inv.paymentMethod}</td>
                      <td
                        className={`py-3 px-3 font-medium ${
                          inv.status === 'Paid'
                            ? 'text-[#15803D]'
                            : inv.status === 'Pending'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {inv.status}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenInvoice(inv);
                          }}
                          className="font-medium text-[#0F766E] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          View / Print
                        </button>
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

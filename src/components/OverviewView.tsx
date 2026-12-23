import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Invoice, NavView, Product, ShopSettings } from '../types';
import {
  formatCompactNumber,
  formatDateTime,
  formatMoney,
  formatShortDate,
  getStockStatus,
  isSameDay,
} from '../utils/format';

interface OverviewViewProps {
  products: Product[];
  invoices: Invoice[];
  settings: ShopSettings;
  onNavigate: (view: NavView) => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onQuickRestock: (product: Product) => void;
}

export function OverviewView({
  products,
  invoices,
  settings,
  onNavigate,
  onOpenInvoice,
  onQuickRestock,
}: OverviewViewProps) {
  const c = settings.currencySymbol;

  const stats = useMemo(() => {
    const today = new Date();
    const validInvoices = invoices.filter((i) => i.status !== 'Void');
    const todayInvoices = validInvoices.filter((i) => isSameDay(i.createdAt, today));
    const todaySales = todayInvoices.reduce((acc, i) => acc + i.grandTotal, 0);
    const totalPending = validInvoices
      .filter((i) => i.status === 'Pending')
      .reduce((acc, i) => acc + (i.grandTotal - i.amountPaid), 0);
    const pendingCount = validInvoices.filter((i) => i.status === 'Pending').length;

    const inventoryCostValue = products.reduce((acc, p) => acc + p.costPrice * Math.max(0, p.stock), 0);
    const totalUnits = products.reduce((acc, p) => acc + Math.max(0, p.stock), 0);
    const lowStockProducts = products
      .filter((p) => getStockStatus(p) !== 'In Stock')
      .sort((a, b) => a.stock - b.stock);

    const days: Array<{ key: string; label: string; total: number; count: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      d.setHours(0, 0, 0, 0);
      const dayBills = validInvoices.filter((i) => isSameDay(i.createdAt, d));
      days.push({
        key: d.toISOString(),
        label: offset === 0 ? 'Today' : formatShortDate(d.toISOString()),
        total: dayBills.reduce((acc, i) => acc + i.grandTotal, 0),
        count: dayBills.length,
      });
    }

    const sevenDayRevenue = days.reduce((acc, d) => acc + d.total, 0);
    const maxDaily = Math.max(1, ...days.map((d) => d.total));

    const methodMap = new Map<string, number>();
    for (const inv of validInvoices) {
      methodMap.set(inv.paymentMethod, (methodMap.get(inv.paymentMethod) ?? 0) + inv.grandTotal);
    }

    return {
      todaySales,
      todayCount: todayInvoices.length,
      totalPending,
      pendingCount,
      inventoryCostValue,
      totalUnits,
      lowStockProducts,
      days,
      sevenDayRevenue,
      maxDaily,
      methodTotals: Array.from(methodMap.entries()).sort((a, b) => b[1] - a[1]),
      validRevenueTotal: validInvoices.reduce((acc, i) => acc + i.grandTotal, 0),
    };
  }, [invoices, products]);

  return (
    <div className="space-y-6">
      {/* KPI row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Today&apos;s Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {formatMoney(stats.todaySales, c)}
          </p>
          <p className="mt-1.5 text-xs text-[#475569] tabular-nums">
            {stats.todayCount} {stats.todayCount === 1 ? 'invoice' : 'invoices'} billed today
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Stock Value at Cost</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {formatMoney(stats.inventoryCostValue, c)}
          </p>
          <p className="mt-1.5 text-xs text-[#475569] tabular-nums">
            {formatCompactNumber(stats.totalUnits)} units · {products.length} SKUs
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Pending Receivables</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#0F172A] tabular-nums">
            {formatMoney(stats.totalPending, c)}
          </p>
          <p className="mt-1.5 text-xs text-[#475569] tabular-nums">
            {stats.pendingCount} unpaid credit {stats.pendingCount === 1 ? 'bill' : 'bills'}
          </p>
        </div>

        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Low / Out of Stock</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              stats.lowStockProducts.length > 0 ? 'text-[#B45309]' : 'text-[#0F172A]'
            }`}
          >
            {stats.lowStockProducts.length}
          </p>
          <p className="mt-1.5 text-xs text-[#475569]">
            {stats.lowStockProducts.filter((p) => p.stock === 0).length} out of stock · reorder review
          </p>
        </div>
      </section>

      {/* Sales chart + Payment breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Last 7 Days Billing</h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Daily invoice totals excluding voided bills
              </p>
            </div>
            <p className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
              {formatMoney(stats.sevenDayRevenue, c)}
            </p>
          </div>

          <div className="mt-6 flex h-48 items-end gap-3 border-b border-[#E2E6EC] pb-2">
            {stats.days.map((day) => {
              const heightPct = day.total > 0 ? Math.max(8, Math.round((day.total / stats.maxDaily) * 100)) : 2;
              return (
                <div key={day.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="font-mono text-[11px] text-[#475569] tabular-nums">
                    {day.total > 0 ? formatMoney(day.total, c).replace('.00', '') : '—'}
                  </span>
                  <div className="flex h-[132px] w-full max-w-[54px] items-end">
                    <div
                      className={`w-full rounded-t transition-opacity ${
                        day.label === 'Today' ? 'bg-[#0F766E]' : 'bg-[#0F172A]/80 group-hover:bg-[#0F766E]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: ${formatMoney(day.total, c)} (${day.count} bills)`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-3">
            {stats.days.map((day) => (
              <div key={`lbl-${day.key}`} className="flex-1 text-center text-[11px] text-[#64748B]">
                {day.label}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col rounded-lg border border-[#E2E6EC] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#0F172A]">Payment Breakdown</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">Share across recorded invoices</p>

          <div className="mt-6 flex-1 space-y-4">
            {stats.methodTotals.length === 0 ? (
              <p className="text-xs text-[#64748B]">No sales recorded yet.</p>
            ) : (
              stats.methodTotals.map(([method, amount]) => {
                const share =
                  stats.validRevenueTotal > 0 ? Math.round((amount / stats.validRevenueTotal) * 100) : 0;
                return (
                  <div key={method}>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#0F172A]">{method}</span>
                      <span className="font-mono text-[#475569] tabular-nums">
                        {formatMoney(amount, c)} · {share}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EC]">
                      <div
                        className="h-full rounded-full bg-[#0F766E]"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
          >
            Open Billing Counter
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Low stock & Recent invoices */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-lg border border-[#E2E6EC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E6EC] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Low Stock Alerts</h2>
              <p className="text-xs text-[#64748B]">Items at or below reorder level</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage Stock
            </button>
          </div>

          {stats.lowStockProducts.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#64748B]">
              All products are above their reorder threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Product</th>
                    <th className="py-2.5 px-3 text-right font-medium">On Hand</th>
                    <th className="py-2.5 px-3 text-right font-medium">Reorder At</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC]">
                  {stats.lowStockProducts.slice(0, 6).map((item) => {
                    const out = item.stock <= 0;
                    return (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 pl-5 pr-3">
                          <div className="font-medium text-[#0F172A]">{item.name}</div>
                          <div className="font-mono text-[11px] text-[#64748B]">
                            {item.sku} · {item.supplier || item.category}
                          </div>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-medium tabular-nums ${
                            out ? 'text-[#B91C1C]' : 'text-[#B45309]'
                          }`}
                        >
                          {item.stock} {item.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-[#64748B] tabular-nums">
                          {item.reorderLevel}
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => onQuickRestock(item)}
                            className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            Restock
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

        <div className="rounded-lg border border-[#E2E6EC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E6EC] px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Recent Invoices</h2>
              <p className="text-xs text-[#64748B]">Latest bills generated at the counter</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-medium text-[#0F766E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
            </button>
          </div>

          {invoices.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#64748B]">
              No invoices created yet. Start a bill in the Billing tab.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Invoice</th>
                    <th className="py-2.5 px-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 pr-5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC]">
                  {invoices.slice(0, 6).map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => onOpenInvoice(inv)}
                      className="cursor-pointer hover:bg-[#F8FAFC]"
                    >
                      <td className="py-2.5 pl-5 pr-3">
                        <div className="font-mono font-medium text-[#0F172A]">{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {formatDateTime(inv.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#334155]">
                        {inv.customerName}
                      </td>
                      <td
                        className={`py-2.5 px-3 font-medium ${
                          inv.status === 'Paid'
                            ? 'text-[#15803D]'
                            : inv.status === 'Pending'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {inv.status} · {inv.paymentMethod}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono font-medium text-[#0F172A] tabular-nums">
                        {formatMoney(inv.grandTotal, c)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

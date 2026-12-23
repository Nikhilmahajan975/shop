import { useEffect, useState } from 'react';
import { Check, Printer, RotateCcw, X } from 'lucide-react';
import type { Invoice, ShopSettings } from '../types';
import { formatDateTime, formatMoney } from '../utils/format';

interface InvoicePreviewModalProps {
  invoice: Invoice | null;
  settings: ShopSettings;
  onClose: () => void;
  onMarkPaid: (invoiceId: string) => void;
  onRequestVoid: (invoice: Invoice) => void;
}

export function InvoicePreviewModal({
  invoice,
  settings,
  onClose,
  onMarkPaid,
  onRequestVoid,
}: InvoicePreviewModalProps) {
  const [paperMode, setPaperMode] = useState<'a4' | 'thermal'>('a4');

  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const c = settings.currencySymbol;
  const totalDiscount = invoice.itemDiscounts + invoice.billDiscountAmount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 print-only-container"
      role="dialog"
      aria-modal="true"
      aria-label={`Invoice ${invoice.invoiceNumber}`}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#E2E6EC] bg-white print-only-container">
        {/* Action bar hidden on print */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8FAFC] px-5 py-3.5 no-print">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              {invoice.invoiceNumber}
            </h3>
            <span className="text-xs text-[#64748B]" aria-hidden="true">·</span>
            <span
              className={`text-xs font-medium ${
                invoice.status === 'Paid'
                  ? 'text-[#15803D]'
                  : invoice.status === 'Pending'
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
              }`}
            >
              {invoice.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-md border border-[#E2E6EC] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPaperMode('a4')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paperMode === 'a4'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                A4 Invoice
              </button>
              <button
                type="button"
                onClick={() => setPaperMode('thermal')}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paperMode === 'thermal'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                80mm Receipt
              </button>
            </div>

            {invoice.status === 'Pending' && (
              <button
                type="button"
                onClick={() => onMarkPaid(invoice.id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#15803D] transition-colors hover:bg-[#F0FDF4] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Mark Paid
              </button>
            )}

            {invoice.status !== 'Void' && (
              <button
                type="button"
                onClick={() => onRequestVoid(invoice)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Void Bill
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#E2E6EC]/60 hover:text-[#0F172A] cursor-pointer"
              aria-label="Close invoice preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="flex-1 overflow-y-auto bg-[#F4F5F7] p-6 print-only-container">
          {paperMode === 'a4' ? (
            <div className="mx-auto max-w-2xl rounded-md border border-[#E2E6EC] bg-white p-8 text-[#0F172A] print-only-container">
              <div className="flex items-start justify-between gap-6 border-b border-[#E2E6EC] pb-6">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                    {settings.shopName}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                    {settings.address}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    {settings.phone} · {settings.email}
                  </p>
                  {settings.taxId && (
                    <p className="mt-1 font-mono text-xs text-[#64748B]">
                      Tax ID: {settings.taxId}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-[#64748B]">Tax Invoice</p>
                  <p className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                    {invoice.invoiceNumber}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    {formatDateTime(invoice.createdAt)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E6EC] pb-5 text-xs">
                <div>
                  <p className="font-medium text-[#64748B]">Billed To</p>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                    {invoice.customerName}
                  </p>
                  {invoice.customerPhone && (
                    <p className="mt-0.5 text-[#475569]">{invoice.customerPhone}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-medium text-[#64748B]">Payment</p>
                  <p className="mt-1 text-sm font-medium text-[#0F172A]">
                    {invoice.paymentMethod} · {invoice.status}
                  </p>
                  {invoice.taxInclusive && (
                    <p className="mt-0.5 text-[#64748B]">Prices include tax</p>
                  )}
                </div>
              </div>

              <table className="mt-5 w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#0F172A] text-[#475569]">
                    <th className="py-2 pr-3 font-semibold">Item</th>
                    <th className="py-2 px-2 text-right font-semibold">Qty</th>
                    <th className="py-2 px-2 text-right font-semibold">Rate</th>
                    <th className="py-2 px-2 text-right font-semibold">Disc.</th>
                    <th className="py-2 px-2 text-right font-semibold">Tax</th>
                    <th className="py-2 pl-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC]">
                  {invoice.items.map((item) => (
                    <tr key={`${item.productId}-${item.sku}`}>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#0F172A]">{item.name}</div>
                        <div className="font-mono text-[11px] text-[#64748B]">{item.sku}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatMoney(item.unitPrice, c)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#475569]">
                        {item.lineDiscount > 0 ? `-${formatMoney(item.lineDiscount, c)}` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#475569]">
                        {item.taxRate}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-medium tabular-nums">
                        {formatMoney(item.lineTotal, c)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-6 flex flex-col items-end gap-1.5 border-t border-[#E2E6EC] pt-4 text-xs">
                <div className="flex w-64 justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.subtotal, c)}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex w-64 justify-between text-[#475569]">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatMoney(totalDiscount, c)}</span>
                  </div>
                )}
                <div className="flex w-64 justify-between text-[#475569]">
                  <span>{invoice.taxInclusive ? 'Included Tax' : 'Tax Total'}</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.taxTotal, c)}</span>
                </div>
                <div className="mt-1 flex w-64 justify-between border-t border-[#0F172A] pt-2 text-sm font-bold text-[#0F172A]">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.grandTotal, c)}</span>
                </div>
                <div className="flex w-64 justify-between text-[#475569]">
                  <span>Amount Paid</span>
                  <span className="font-mono tabular-nums">{formatMoney(invoice.amountPaid, c)}</span>
                </div>
                {invoice.changeDue > 0 && (
                  <div className="flex w-64 justify-between text-[#475569]">
                    <span>Change Returned</span>
                    <span className="font-mono tabular-nums">{formatMoney(invoice.changeDue, c)}</span>
                  </div>
                )}
              </div>

              {invoice.notes && (
                <div className="mt-6 border-t border-[#E2E6EC] pt-4 text-xs text-[#475569]">
                  <span className="font-medium text-[#0F172A]">Note: </span>
                  {invoice.notes}
                </div>
              )}

              <p className="mt-8 border-t border-dashed border-[#CBD5E1] pt-4 text-center text-xs text-[#64748B]">
                {settings.receiptFooter}
              </p>
            </div>
          ) : (
            <div className="mx-auto w-[302px] border border-[#E2E6EC] bg-white p-5 font-mono text-[11px] leading-snug text-[#0F172A] print-only-container">
              <div className="text-center">
                <div className="text-sm font-bold">{settings.shopName}</div>
                <div className="mt-1 text-[10px] text-[#475569]">{settings.address}</div>
                <div className="text-[10px] text-[#475569]">{settings.phone}</div>
                {settings.taxId && <div className="text-[10px] text-[#475569]">ID: {settings.taxId}</div>}
              </div>

              <div className="my-3 border-t border-dashed border-[#94A3B8]" />

              <div className="space-y-0.5 text-[10px]">
                <div className="flex justify-between">
                  <span>Bill:</span>
                  <span>{invoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>{formatDateTime(invoice.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cust:</span>
                  <span className="truncate max-w-[180px]">{invoice.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pay:</span>
                  <span>{invoice.paymentMethod} ({invoice.status})</span>
                </div>
              </div>

              <div className="my-3 border-t border-dashed border-[#94A3B8]" />

              <div className="space-y-2">
                {invoice.items.map((item) => (
                  <div key={`t-${item.productId}-${item.sku}`}>
                    <div className="font-semibold">{item.name}</div>
                    <div className="flex justify-between text-[10px] tabular-nums">
                      <span>
                        {item.quantity} x {formatMoney(item.unitPrice, c)}
                        {item.discountPercent > 0 ? ` (-${item.discountPercent}%)` : ''}
                      </span>
                      <span>{formatMoney(item.lineTotal, c)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="my-3 border-t border-dashed border-[#94A3B8]" />

              <div className="space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMoney(invoice.subtotal, c)}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatMoney(totalDiscount, c)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{invoice.taxInclusive ? 'Incl. Tax' : 'Tax'}</span>
                  <span>{formatMoney(invoice.taxTotal, c)}</span>
                </div>
                <div className="mt-1 flex justify-between border-t border-[#0F172A] pt-1 text-xs font-bold">
                  <span>TOTAL</span>
                  <span>{formatMoney(invoice.grandTotal, c)}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>Paid</span>
                  <span>{formatMoney(invoice.amountPaid, c)}</span>
                </div>
                {invoice.changeDue > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span>Change</span>
                    <span>{formatMoney(invoice.changeDue, c)}</span>
                  </div>
                )}
              </div>

              <div className="my-3 border-t border-dashed border-[#94A3B8]" />
              <div className="text-center text-[10px] text-[#475569]">{settings.receiptFooter}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

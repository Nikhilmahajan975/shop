import type { CartItem, InvoiceItem, Product, StockStatus } from '../types';

export function formatMoney(amount: number, currencySymbol: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safe));
  return `${safe < 0 ? '-' : ''}${currencySymbol}${formatted}`;
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function getStockStatus(product: Product): StockStatus {
  if (product.stock <= 0) return 'Out of Stock';
  if (product.stock <= product.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

export function calculateMarginPercent(cost: number, sell: number): number {
  if (sell <= 0) return 0;
  return ((sell - cost) / sell) * 100;
}

export function computeCartTotals(
  cart: CartItem[],
  products: Product[],
  billDiscountType: 'flat' | 'percent',
  billDiscountValue: number,
  taxInclusive: boolean,
): {
  items: InvoiceItem[];
  subtotal: number;
  itemDiscounts: number;
  billDiscountAmount: number;
  taxTotal: number;
  grandTotal: number;
} {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const rawItems: InvoiceItem[] = [];

  for (const entry of cart) {
    const product = productMap.get(entry.productId);
    if (!product || entry.quantity <= 0) continue;

    const lineSubtotal = round2(product.sellingPrice * entry.quantity);
    const pct = Math.min(100, Math.max(0, entry.discountPercent || 0));
    const lineDiscount = round2(lineSubtotal * (pct / 100));
    const netLine = round2(lineSubtotal - lineDiscount);

    rawItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      unit: product.unit,
      unitPrice: product.sellingPrice,
      quantity: entry.quantity,
      discountPercent: pct,
      taxRate: product.taxRate,
      lineSubtotal,
      lineDiscount,
      lineTax: 0,
      lineTotal: netLine,
    });
  }

  const subtotal = round2(rawItems.reduce((acc, i) => acc + i.lineSubtotal, 0));
  const itemDiscounts = round2(rawItems.reduce((acc, i) => acc + i.lineDiscount, 0));
  const afterItemDiscount = round2(Math.max(0, subtotal - itemDiscounts));

  const safeBillDisc = Math.max(0, billDiscountValue || 0);
  const billDiscountAmount =
    billDiscountType === 'percent'
      ? round2(afterItemDiscount * (Math.min(100, safeBillDisc) / 100))
      : round2(Math.min(afterItemDiscount, safeBillDisc));

  const billDiscFactor =
    afterItemDiscount > 0 ? (afterItemDiscount - billDiscountAmount) / afterItemDiscount : 1;

  let taxTotal = 0;
  const items = rawItems.map((item) => {
    const netAfterAllDiscounts = round2((item.lineSubtotal - item.lineDiscount) * billDiscFactor);
    const rate = Math.max(0, item.taxRate) / 100;
    let lineTax = 0;
    let lineTotal = netAfterAllDiscounts;

    if (rate > 0) {
      if (taxInclusive) {
        lineTax = round2(netAfterAllDiscounts - netAfterAllDiscounts / (1 + rate));
        lineTotal = netAfterAllDiscounts;
      } else {
        lineTax = round2(netAfterAllDiscounts * rate);
        lineTotal = round2(netAfterAllDiscounts + lineTax);
      }
    }

    taxTotal = round2(taxTotal + lineTax);
    return { ...item, lineTax, lineTotal };
  });

  const grandTotal = taxInclusive
    ? round2(afterItemDiscount - billDiscountAmount)
    : round2(afterItemDiscount - billDiscountAmount + taxTotal);

  return {
    items,
    subtotal,
    itemDiscounts,
    billDiscountAmount,
    taxTotal,
    grandTotal,
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isSameDay(aIso: string, bDate: Date): boolean {
  const d = new Date(aIso);
  return (
    d.getFullYear() === bDate.getFullYear() &&
    d.getMonth() === bDate.getMonth() &&
    d.getDate() === bDate.getDate()
  );
}

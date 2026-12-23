import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, PauseCircle, PlayCircle, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  CartItem,
  HeldBill,
  Invoice,
  PaymentMethod,
  Product,
  ShopSettings,
} from '../types';
import type { CreateInvoiceInput } from '../hooks/useShopStore';
import { computeCartTotals, formatDateTime, formatMoney, getStockStatus } from '../utils/format';

interface BillingViewProps {
  products: Product[];
  heldBills: HeldBill[];
  settings: ShopSettings;
  onCreateInvoice: (input: CreateInvoiceInput) => { invoice?: Invoice; error?: string };
  onHoldBill: (bill: Omit<HeldBill, 'id' | 'createdAt'>) => void;
  onRemoveHeldBill: (holdId: string) => void;
  onInvoiceCreated: (invoice: Invoice) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'UPI', 'Credit'];

export function BillingView({
  products,
  heldBills,
  settings,
  onCreateInvoice,
  onHoldBill,
  onRemoveHeldBill,
  onInvoiceCreated,
  onNotify,
}: BillingViewProps) {
  const c = settings.currencySymbol;
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [billDiscountType, setBillDiscountType] = useState<'flat' | 'percent'>('flat');
  const [billDiscountValue, setBillDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [amountTendered, setAmountTendered] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['All', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => (selectedCategory === 'All' ? true : p.category === selectedCategory))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, query, selectedCategory]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const cartQtyMap = useMemo(() => new Map(cart.map((item) => [item.productId, item.quantity])), [cart]);

  const parsedDiscount = Math.max(0, Number.parseFloat(billDiscountValue) || 0);
  const totals = useMemo(
    () =>
      computeCartTotals(
        cart,
        products,
        billDiscountType,
        parsedDiscount,
        settings.taxInclusive,
      ),
    [cart, products, billDiscountType, parsedDiscount, settings.taxInclusive],
  );

  const numericTendered =
    amountTendered.trim() === ''
      ? paymentMethod === 'Credit'
        ? 0
        : totals.grandTotal
      : Math.max(0, Number.parseFloat(amountTendered) || 0);

  const changeDue =
    paymentMethod === 'Cash' ? Math.max(0, numericTendered - totals.grandTotal) : 0;
  const remainingDue =
    paymentMethod === 'Credit' ? Math.max(0, totals.grandTotal - numericTendered) : 0;

  const addProductToCart = (product: Product) => {
    if (product.stock <= 0) {
      onNotify(`${product.name} is out of stock.`, 'error');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          onNotify(`Only ${product.stock} ${product.unit} available in stock.`, 'error');
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { productId: product.id, quantity: 1, discountPercent: 0 }];
    });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exactMatch = products.find(
      (p) => p.barcode.toLowerCase() === q || p.sku.toLowerCase() === q,
    );
    if (exactMatch) {
      addProductToCart(exactMatch);
      setQuery('');
      return;
    }
    if (filteredProducts.length === 1) {
      addProductToCart(filteredProducts[0]);
      setQuery('');
    }
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    const product = productMap.get(productId);
    if (!product) return;
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const capped = Math.min(product.stock, Math.floor(nextQty));
    if (nextQty > product.stock) {
      onNotify(`Max available stock for ${product.name} is ${product.stock}.`, 'error');
    }
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: capped } : item)),
    );
  };

  const updateItemDiscount = (productId: string, rawVal: string) => {
    const val = Math.min(100, Math.max(0, Number.parseFloat(rawVal) || 0));
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, discountPercent: val } : item,
      ),
    );
  };

  const resetBillForm = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setBillDiscountValue('');
    setAmountTendered('');
    setNotes('');
    setPaymentMethod('Cash');
  };

  const handleHoldCurrentBill = () => {
    if (cart.length === 0) {
      onNotify('Add items before holding a bill.', 'info');
      return;
    }
    const label = customerName.trim() || `Bill (${cart.reduce((a, b) => a + b.quantity, 0)} items)`;
    onHoldBill({
      label,
      customerName,
      customerPhone,
      items: cart,
      billDiscountType,
      billDiscountValue: parsedDiscount,
      notes,
    });
    resetBillForm();
    onNotify(`Held "${label}" for later.`, 'info');
  };

  const handleResumeHeldBill = (held: HeldBill) => {
    setCart(held.items);
    setCustomerName(held.customerName);
    setCustomerPhone(held.customerPhone);
    setBillDiscountType(held.billDiscountType);
    setBillDiscountValue(held.billDiscountValue > 0 ? String(held.billDiscountValue) : '');
    setNotes(held.notes);
    onRemoveHeldBill(held.id);
    setShowHeldDrawer(false);
    onNotify(`Resumed "${held.label}".`, 'info');
  };

  const handleGenerateBill = () => {
    if (cart.length === 0) {
      onNotify('Add at least one item to generate a bill.', 'error');
      return;
    }
    if (paymentMethod === 'Cash' && amountTendered.trim() !== '' && numericTendered < totals.grandTotal) {
      onNotify('Cash received is less than the grand total.', 'error');
      return;
    }

    const result = onCreateInvoice({
      customerName,
      customerPhone,
      cart,
      billDiscountType,
      billDiscountValue: parsedDiscount,
      paymentMethod,
      amountPaid: numericTendered,
      notes,
    });

    if (result.error) {
      onNotify(result.error, 'error');
      return;
    }

    if (result.invoice) {
      resetBillForm();
      onInvoiceCreated(result.invoice);
      onNotify(`Generated ${result.invoice.invoiceNumber} and updated stock.`, 'success');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left: Catalog Picker */}
      <section className="flex min-h-[600px] flex-col rounded-lg border border-[#E2E6EC] bg-white">
        <div className="border-b border-[#E2E6EC] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search item name, SKU, or scan barcode (Press /)"
                className="w-full rounded-md border border-[#CBD5E1] bg-white py-2 pl-9 pr-8 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none"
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

            {heldBills.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHeldDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#E2E6EC]/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlayCircle className="h-3.5 w-3.5 text-[#0F766E]" />
                Held Bills ({heldBills.length})
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F4F5F7] text-[#475569] hover:bg-[#E2E6EC] hover:text-[#0F172A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {showHeldDrawer && heldBills.length > 0 && (
          <div className="border-b border-[#E2E6EC] bg-[#F8FAFC] p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-[#0F172A]">Parked Bills</p>
              <button
                type="button"
                onClick={() => setShowHeldDrawer(false)}
                className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-2">
              {heldBills.map((held) => (
                <div
                  key={held.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-[#E2E6EC] bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-[#0F172A]">{held.label}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {held.items.reduce((a, b) => a + b.quantity, 0)} items · {formatDateTime(held.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResumeHeldBill(held)}
                      className="font-medium text-[#0F766E] hover:underline cursor-pointer"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveHeldBill(held.id)}
                      className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                      aria-label="Discard held bill"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4">
          {filteredProducts.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-[#0F172A]">No matching items</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Try a different SKU, barcode, or category filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const status = getStockStatus(product);
                const inCartQty = cartQtyMap.get(product.id) ?? 0;
                const isOut = product.stock <= 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => addProductToCart(product)}
                    className={`flex flex-col justify-between rounded-md border p-3.5 text-left transition-colors ${
                      isOut
                        ? 'cursor-not-allowed border-[#E2E6EC] bg-[#F8FAFC] opacity-60'
                        : inCartQty > 0
                          ? 'cursor-pointer border-[#0F766E] bg-[#0F766E]/[0.03]'
                          : 'cursor-pointer border-[#E2E6EC] bg-white hover:border-[#94A3B8]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                        <span className="font-mono">{product.sku}</span>
                        {inCartQty > 0 && (
                          <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                            In bill: {inCartQty}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-medium leading-snug text-[#0F172A] line-clamp-2">
                        {product.name}
                      </h3>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {product.category} · Tax {product.taxRate}%
                      </p>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-[#E2E6EC]/80 pt-2.5">
                      <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                        {formatMoney(product.sellingPrice, c)}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          status === 'Out of Stock'
                            ? 'text-[#B91C1C]'
                            : status === 'Low Stock'
                              ? 'text-[#B45309]'
                              : 'text-[#475569]'
                        }`}
                      >
                        {product.stock} {product.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right: Current Bill */}
      <aside className="flex flex-col rounded-lg border border-[#E2E6EC] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E6EC] px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Current Bill</h2>
            <p className="font-mono text-[11px] text-[#64748B]">
              Next: {settings.invoicePrefix}{settings.nextInvoiceSequence}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleHoldCurrentBill}
              className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap cursor-pointer"
              title="Pause this bill and start another"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Hold
            </button>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={resetBillForm}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Customer info */}
        <div className="grid grid-cols-2 gap-2.5 border-b border-[#E2E6EC] p-4">
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Customer name (Walk-in)"
            className="rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none"
          />
          <input
            type="text"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Phone (optional)"
            className="rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none"
          />
        </div>

        {/* Line items */}
        <div className="max-h-[290px] min-h-[160px] flex-1 overflow-y-auto divide-y divide-[#E2E6EC] px-4">
          {totals.items.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center text-center">
              <p className="text-xs font-medium text-[#475569]">Bill is empty</p>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                Click items on the left or scan a barcode to add.
              </p>
            </div>
          ) : (
            totals.items.map((item) => {
              const prod = productMap.get(item.productId);
              return (
                <div key={item.productId} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[#0F172A]">{item.name}</p>
                      <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                        {formatMoney(item.unitPrice, c)} / {item.unit} · Tax {item.taxRate}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, 0)}
                      className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                      aria-label={`Remove ${item.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={prod?.stock ?? 9999}
                        value={item.quantity}
                        onChange={(e) => updateCartQty(item.productId, Number(e.target.value))}
                        className="h-6 w-12 rounded border border-[#CBD5E1] text-center font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px] text-[#64748B]">
                        <span>Disc%</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discountPercent || ''}
                          onChange={(e) => updateItemDiscount(item.productId, e.target.value)}
                          placeholder="0"
                          className="h-6 w-11 rounded border border-[#CBD5E1] px-1 text-right font-mono text-[11px] text-[#0F172A] tabular-nums focus:border-[#0F766E] focus:outline-none"
                        />
                      </label>
                      <span className="min-w-[68px] text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                        {formatMoney(item.lineTotal, c)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Totals & Checkout */}
        <div className="space-y-3 border-t border-[#E2E6EC] bg-[#F8FAFC] p-4 rounded-b-lg">
          {/* Bill discount */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[#475569]">Bill Discount</span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded border border-[#CBD5E1] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setBillDiscountType('flat')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    billDiscountType === 'flat'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569]'
                  }`}
                >
                  {c}
                </button>
                <button
                  type="button"
                  onClick={() => setBillDiscountType('percent')}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                    billDiscountType === 'percent'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569]'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min={0}
                step="0.01"
                value={billDiscountValue}
                onChange={(e) => setBillDiscountValue(e.target.value)}
                placeholder="0"
                className="w-20 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-right font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          {/* Summary lines */}
          <div className="space-y-1 border-t border-[#E2E6EC] pt-2.5 text-xs">
            <div className="flex justify-between text-[#475569]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(totals.subtotal, c)}</span>
            </div>
            {totals.itemDiscounts + totals.billDiscountAmount > 0 && (
              <div className="flex justify-between text-[#475569]">
                <span>Discounts</span>
                <span className="font-mono tabular-nums">
                  -{formatMoney(totals.itemDiscounts + totals.billDiscountAmount, c)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#475569]">
              <span>{settings.taxInclusive ? 'Tax (Included)' : 'Tax'}</span>
              <span className="font-mono tabular-nums">{formatMoney(totals.taxTotal, c)}</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-[#CBD5E1] pt-2 text-base font-bold text-[#0F172A]">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(totals.grandTotal, c)}</span>
            </div>
          </div>

          {/* Payment method */}
          <div className="grid grid-cols-4 gap-1 rounded-md border border-[#E2E6EC] bg-white p-1">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => {
                  setPaymentMethod(method);
                  setAmountTendered('');
                }}
                className={`rounded py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  paymentMethod === method
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          {(paymentMethod === 'Cash' || paymentMethod === 'Credit') && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#475569]">
                {paymentMethod === 'Cash' ? 'Cash Received' : 'Advance Paid'}
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={amountTendered}
                onChange={(e) => setAmountTendered(e.target.value)}
                placeholder={paymentMethod === 'Cash' ? totals.grandTotal.toFixed(2) : '0.00'}
                className="w-28 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-right font-mono text-xs tabular-nums focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          )}

          {paymentMethod === 'Cash' && totals.grandTotal > 0 && changeDue > 0 && (
            <div className="flex justify-between text-xs font-medium text-[#15803D]">
              <span>Change Due</span>
              <span className="font-mono tabular-nums">{formatMoney(changeDue, c)}</span>
            </div>
          )}

          {paymentMethod === 'Credit' && remainingDue > 0 && (
            <div className="flex justify-between text-xs font-medium text-[#B45309]">
              <span>Balance Receivable</span>
              <span className="font-mono tabular-nums">{formatMoney(remainingDue, c)}</span>
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bill note (optional)"
            className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:outline-none"
          />

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={handleGenerateBill}
            className="w-full rounded-md bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#115E59] disabled:cursor-not-allowed disabled:bg-[#94A3B8] cursor-pointer"
          >
            Generate Bill · {formatMoney(totals.grandTotal, c)}
          </button>
        </div>
      </aside>
    </div>
  );
}

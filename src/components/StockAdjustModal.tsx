import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Product } from '../types';
import type { StockAdjustmentInput } from '../hooks/useShopStore';

interface StockAdjustModalProps {
  product: Product | null;
  onClose: () => void;
  onConfirm: (input: StockAdjustmentInput) => void;
}

const ADJUST_TYPES: Array<{
  value: StockAdjustmentInput['type'];
  label: string;
  hint: string;
}> = [
  { value: 'Restock', label: 'Restock (+)', hint: 'Add received supplier stock' },
  { value: 'Return', label: 'Return (+)', hint: 'Customer returned goods' },
  { value: 'Damage', label: 'Damage (-)', hint: 'Damaged, expired, or lost' },
  { value: 'Audit', label: 'Set Count (=)', hint: 'Override with physical count' },
];

export function StockAdjustModal({ product, onClose, onConfirm }: StockAdjustModalProps) {
  const [type, setType] = useState<StockAdjustmentInput['type']>('Restock');
  const [quantity, setQuantity] = useState('10');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!product) return;
    setType('Restock');
    setQuantity('10');
    setReference('');
    setNote('');
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const qtyNum = Math.max(0, Math.floor(Number.parseFloat(quantity) || 0));
  const projectedStock =
    type === 'Restock' || type === 'Return'
      ? product.stock + qtyNum
      : type === 'Damage'
        ? Math.max(0, product.stock - qtyNum)
        : qtyNum;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      productId: product.id,
      type,
      quantity: qtyNum,
      reference,
      note,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Adjust stock for ${product.name}`}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-lg border border-[#E2E6EC] bg-white"
      >
        <div className="flex items-start justify-between border-b border-[#E2E6EC] px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">Adjust Stock</h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {product.sku} · {product.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F4F5F7] hover:text-[#0F172A] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {ADJUST_TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setType(option.value);
                  if (option.value === 'Audit') {
                    setQuantity(String(product.stock));
                  }
                }}
                className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                  type === option.value
                    ? 'border-[#0F766E] bg-[#0F766E]/[0.05] text-[#0F172A]'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="font-semibold">{option.label}</div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">{option.hint}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-md border border-[#E2E6EC] bg-[#F8FAFC] px-4 py-3 font-mono tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-[#64748B]">Current</div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {product.stock} {product.unit}
              </div>
            </div>
            <span className="text-[#94A3B8]">→</span>
            <div className="text-right">
              <div className="font-sans text-[11px] text-[#64748B]">After Adjustment</div>
              <div className="text-sm font-semibold text-[#0F766E]">
                {projectedStock} {product.unit}
              </div>
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#334155]">
              {type === 'Audit' ? 'New Physical Count' : 'Quantity'}
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-[#334155]">Reference (PO #, Invoice #, etc.)</label>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g., PO-4025"
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-medium text-[#334155]">Note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reason for stock change"
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E2E6EC] bg-[#F8FAFC] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={projectedStock === product.stock}
            className="rounded-md bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:cursor-not-allowed disabled:bg-[#94A3B8] cursor-pointer"
          >
            Apply Adjustment
          </button>
        </div>
      </form>
    </div>
  );
}

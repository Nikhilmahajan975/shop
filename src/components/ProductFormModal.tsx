import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Product, ShopSettings } from '../types';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  existingCategories: string[];
  settings: ShopSettings;
  onClose: () => void;
  onSave: (data: Omit<Product, 'id' | 'updatedAt'>, editingId?: string) => void;
}

const DEFAULT_UNITS = ['pcs', 'pack', 'set', 'box', 'roll', 'pair', 'kg', 'ltr'];

export function ProductFormModal({
  open,
  editingProduct,
  existingCategories,
  settings,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [stock, setStock] = useState('');
  const [reorderLevel, setReorderLevel] = useState('');
  const [supplier, setSupplier] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setBarcode(editingProduct.barcode);
      setCategory(editingProduct.category);
      setUnit(editingProduct.unit);
      setCostPrice(String(editingProduct.costPrice));
      setSellingPrice(String(editingProduct.sellingPrice));
      setTaxRate(String(editingProduct.taxRate));
      setStock(String(editingProduct.stock));
      setReorderLevel(String(editingProduct.reorderLevel));
      setSupplier(editingProduct.supplier);
    } else {
      setName('');
      setSku('');
      setBarcode('');
      setCategory(existingCategories[0] ?? 'General');
      setUnit('pcs');
      setCostPrice('');
      setSellingPrice('');
      setTaxRate(String(settings.defaultTaxRate));
      setStock('0');
      setReorderLevel('10');
      setSupplier('');
    }
    setError('');
  }, [open, editingProduct, existingCategories, settings.defaultTaxRate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSku = sku.trim().toUpperCase();
    if (!cleanName) {
      setError('Product name is required.');
      return;
    }
    if (!cleanSku) {
      setError('SKU code is required.');
      return;
    }
    const cost = Number.parseFloat(costPrice);
    const sell = Number.parseFloat(sellingPrice);
    if (!Number.isFinite(cost) || cost < 0) {
      setError('Enter a valid cost price.');
      return;
    }
    if (!Number.isFinite(sell) || sell <= 0) {
      setError('Selling price must be greater than zero.');
      return;
    }
    const qty = Math.max(0, Math.floor(Number.parseFloat(stock) || 0));
    const reorder = Math.max(0, Math.floor(Number.parseFloat(reorderLevel) || 0));
    const tax = Math.min(100, Math.max(0, Number.parseFloat(taxRate) || 0));

    onSave(
      {
        name: cleanName,
        sku: cleanSku,
        barcode: barcode.trim(),
        category: category.trim() || 'General',
        unit: unit.trim() || 'pcs',
        costPrice: cost,
        sellingPrice: sell,
        taxRate: tax,
        stock: qty,
        reorderLevel: reorder,
        supplier: supplier.trim(),
      },
      editingProduct?.id,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Edit Product' : 'Add Product'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl overflow-hidden rounded-lg border border-[#E2E6EC] bg-white"
      >
        <div className="flex items-center justify-between border-b border-[#E2E6EC] px-6 py-4">
          <h3 className="text-base font-semibold text-[#0F172A]">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F4F5F7] hover:text-[#0F172A] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5 text-xs">
          {error && (
            <p className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 font-medium text-[#B91C1C]">
              {error}
            </p>
          )}

          <div>
            <label className="block font-medium text-[#334155]">Product Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., 6-Outlet Surge Protector Strip"
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#334155]">SKU Code</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g., ELC-120"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm uppercase text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Barcode (optional)</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="e.g., 890101001202"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#334155]">Category</label>
              <input
                type="text"
                list="category-options"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Select or type category"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
              <datalist id="category-options">
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                {DEFAULT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#334155]">
                Cost Price ({settings.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">
                Selling Price ({settings.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0.00"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Tax Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                placeholder="8"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#334155]">
                {editingProduct ? 'Current Stock' : 'Opening Stock'}
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Reorder Level</label>
              <input
                type="number"
                min="0"
                step="1"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Supplier</label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Vendor name"
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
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
            className="rounded-md bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] cursor-pointer"
          >
            {editingProduct ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>
    </div>
  );
}

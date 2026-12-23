import { useCallback, useEffect, useState } from 'react';
import { createSeedDatabase, DEFAULT_SETTINGS } from '../data/seedData';
import type {
  CartItem,
  HeldBill,
  Invoice,
  MovementType,
  PaymentMethod,
  Product,
  ShopDatabase,
  ShopSettings,
  StockMovement,
} from '../types';
import { computeCartTotals, makeId, round2 } from '../utils/format';

const STORAGE_KEY = 'ledgerdesk_db_v1';

function loadDatabase(): ShopDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDatabase();
    const parsed = JSON.parse(raw) as Partial<ShopDatabase>;
    if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.invoices)) {
      return createSeedDatabase();
    }
    return {
      version: 1,
      products: parsed.products,
      invoices: parsed.invoices,
      movements: Array.isArray(parsed.movements) ? parsed.movements : [],
      heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createSeedDatabase();
  }
}

export interface CreateInvoiceInput {
  customerName: string;
  customerPhone: string;
  cart: CartItem[];
  billDiscountType: 'flat' | 'percent';
  billDiscountValue: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  notes: string;
}

export interface StockAdjustmentInput {
  productId: string;
  type: Extract<MovementType, 'Restock' | 'Return' | 'Damage' | 'Audit'>;
  quantity: number; // for Audit, target final quantity; for others, positive amount
  reference: string;
  note: string;
}

export function useShopStore() {
  const [db, setDb] = useState<ShopDatabase>(() => loadDatabase());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Storage quota exceeded or unavailable; state remains in memory
    }
  }, [db]);

  const addProduct = useCallback(
    (input: Omit<Product, 'id' | 'updatedAt'>): Product => {
      const now = new Date().toISOString();
      const newProduct: Product = {
        ...input,
        id: makeId('prod'),
        updatedAt: now,
      };
      setDb((prev) => {
        const movements = [...prev.movements];
        if (newProduct.stock > 0) {
          movements.unshift({
            id: makeId('mov'),
            productId: newProduct.id,
            sku: newProduct.sku,
            productName: newProduct.name,
            type: 'Restock',
            quantityDelta: newProduct.stock,
            previousStock: 0,
            newStock: newProduct.stock,
            reference: 'OPENING',
            note: 'Opening stock added with new item',
            createdAt: now,
          });
        }
        return {
          ...prev,
          products: [newProduct, ...prev.products],
          movements,
        };
      });
      return newProduct;
    },
    [],
  );

  const updateProduct = useCallback((id: string, patch: Partial<Omit<Product, 'id'>>) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const target = prev.products.find((p) => p.id === id);
      if (!target) return prev;
      const nextProducts = prev.products.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: now } : p,
      );
      const movements = [...prev.movements];
      if (typeof patch.stock === 'number' && patch.stock !== target.stock) {
        movements.unshift({
          id: makeId('mov'),
          productId: target.id,
          sku: patch.sku ?? target.sku,
          productName: patch.name ?? target.name,
          type: 'Audit',
          quantityDelta: patch.stock - target.stock,
          previousStock: target.stock,
          newStock: patch.stock,
          reference: 'ITEM-EDIT',
          note: 'Stock edited from inventory item form',
          createdAt: now,
        });
      }
      return { ...prev, products: nextProducts, movements };
    });
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  }, []);

  const adjustStock = useCallback((input: StockAdjustmentInput) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const target = prev.products.find((p) => p.id === input.productId);
      if (!target) return prev;

      const qty = Math.max(0, Math.floor(input.quantity));
      let newStock = target.stock;
      if (input.type === 'Restock' || input.type === 'Return') {
        newStock = target.stock + qty;
      } else if (input.type === 'Damage') {
        newStock = Math.max(0, target.stock - qty);
      } else {
        newStock = qty;
      }

      const delta = newStock - target.stock;
      if (delta === 0) return prev;

      const movement: StockMovement = {
        id: makeId('mov'),
        productId: target.id,
        sku: target.sku,
        productName: target.name,
        type: input.type,
        quantityDelta: delta,
        previousStock: target.stock,
        newStock,
        reference: input.reference.trim() || 'MANUAL',
        note: input.note.trim() || `${input.type} adjustment`,
        createdAt: now,
      };

      return {
        ...prev,
        products: prev.products.map((p) =>
          p.id === target.id ? { ...p, stock: newStock, updatedAt: now } : p,
        ),
        movements: [movement, ...prev.movements],
      };
    });
  }, []);

  const createInvoice = useCallback(
    (input: CreateInvoiceInput): { invoice?: Invoice; error?: string } => {
      if (input.cart.length === 0) {
        return { error: 'Add at least one product to the bill.' };
      }

      const productMap = new Map(db.products.map((p) => [p.id, p]));
      for (const item of input.cart) {
        const prod = productMap.get(item.productId);
        if (!prod) return { error: 'One or more products are no longer available.' };
        if (item.quantity <= 0) return { error: `Invalid quantity for ${prod.name}.` };
        if (item.quantity > prod.stock) {
          return {
            error: `Insufficient stock for ${prod.name} (${prod.stock} ${prod.unit} available).`,
          };
        }
      }

      const totals = computeCartTotals(
        input.cart,
        db.products,
        input.billDiscountType,
        input.billDiscountValue,
        db.settings.taxInclusive,
      );

      const now = new Date().toISOString();
      const seq = db.settings.nextInvoiceSequence;
      const invoiceNumber = `${db.settings.invoicePrefix}${seq}`;
      const isCredit = input.paymentMethod === 'Credit';
      const paidAmount = isCredit
        ? round2(Math.max(0, Math.min(totals.grandTotal, input.amountPaid)))
        : round2(Math.max(totals.grandTotal, input.amountPaid));
      const changeDue = isCredit ? 0 : round2(Math.max(0, paidAmount - totals.grandTotal));

      const invoice: Invoice = {
        id: makeId('inv'),
        invoiceNumber,
        createdAt: now,
        customerName: input.customerName.trim() || 'Walk-in Customer',
        customerPhone: input.customerPhone.trim(),
        items: totals.items,
        subtotal: totals.subtotal,
        itemDiscounts: totals.itemDiscounts,
        billDiscountType: input.billDiscountType,
        billDiscountValue: input.billDiscountValue,
        billDiscountAmount: totals.billDiscountAmount,
        taxInclusive: db.settings.taxInclusive,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        paymentMethod: input.paymentMethod,
        amountPaid: isCredit ? paidAmount : totals.grandTotal,
        changeDue,
        status: isCredit && paidAmount < totals.grandTotal ? 'Pending' : 'Paid',
        notes: input.notes.trim(),
      };

      const qtyByProduct = new Map<string, number>();
      for (const line of totals.items) {
        qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
      }

      setDb((prev) => {
        const newMovements: StockMovement[] = [];
        const nextProducts = prev.products.map((p) => {
          const sold = qtyByProduct.get(p.id);
          if (!sold) return p;
          const nextStock = Math.max(0, p.stock - sold);
          newMovements.push({
            id: makeId('mov'),
            productId: p.id,
            sku: p.sku,
            productName: p.name,
            type: 'Sale',
            quantityDelta: -(p.stock - nextStock),
            previousStock: p.stock,
            newStock: nextStock,
            reference: invoiceNumber,
            note: `Billed to ${invoice.customerName}`,
            createdAt: now,
          });
          return { ...p, stock: nextStock, updatedAt: now };
        });

        return {
          ...prev,
          products: nextProducts,
          invoices: [invoice, ...prev.invoices],
          movements: [...newMovements, ...prev.movements],
          settings: {
            ...prev.settings,
            nextInvoiceSequence: seq + 1,
          },
        };
      });

      return { invoice };
    },
    [db.products, db.settings],
  );

  const markInvoicePaid = useCallback((invoiceId: string) => {
    setDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: 'Paid', amountPaid: inv.grandTotal, changeDue: 0 }
          : inv,
      ),
    }));
  }, []);

  const voidInvoice = useCallback((invoiceId: string) => {
    const now = new Date().toISOString();
    setDb((prev) => {
      const target = prev.invoices.find((inv) => inv.id === invoiceId);
      if (!target || target.status === 'Void') return prev;

      const qtyByProduct = new Map<string, number>();
      for (const line of target.items) {
        qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
      }

      const restoreMovements: StockMovement[] = [];
      const nextProducts = prev.products.map((p) => {
        const restoreQty = qtyByProduct.get(p.id);
        if (!restoreQty) return p;
        const nextStock = p.stock + restoreQty;
        restoreMovements.push({
          id: makeId('mov'),
          productId: p.id,
          sku: p.sku,
          productName: p.name,
          type: 'Void Restore',
          quantityDelta: restoreQty,
          previousStock: p.stock,
          newStock: nextStock,
          reference: target.invoiceNumber,
          note: `Stock restored after voiding ${target.invoiceNumber}`,
          createdAt: now,
        });
        return { ...p, stock: nextStock, updatedAt: now };
      });

      return {
        ...prev,
        products: nextProducts,
        invoices: prev.invoices.map((inv) =>
          inv.id === invoiceId ? { ...inv, status: 'Void', amountPaid: 0 } : inv,
        ),
        movements: [...restoreMovements, ...prev.movements],
      };
    });
  }, []);

  const holdBill = useCallback((bill: Omit<HeldBill, 'id' | 'createdAt'>) => {
    const entry: HeldBill = {
      ...bill,
      id: makeId('hold'),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      heldBills: [entry, ...prev.heldBills],
    }));
  }, []);

  const removeHeldBill = useCallback((holdId: string) => {
    setDb((prev) => ({
      ...prev,
      heldBills: prev.heldBills.filter((b) => b.id !== holdId),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<ShopSettings>) => {
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const importDatabase = useCallback((data: ShopDatabase): boolean => {
    if (!data || !Array.isArray(data.products) || !Array.isArray(data.invoices)) {
      return false;
    }
    setDb({
      version: 1,
      products: data.products,
      invoices: data.invoices,
      movements: Array.isArray(data.movements) ? data.movements : [],
      heldBills: Array.isArray(data.heldBills) ? data.heldBills : [],
      settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
    });
    return true;
  }, []);

  const resetToSampleData = useCallback(() => {
    setDb(createSeedDatabase());
  }, []);

  return {
    db,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustStock,
    createInvoice,
    markInvoicePaid,
    voidInvoice,
    holdBill,
    removeHeldBill,
    updateSettings,
    importDatabase,
    resetToSampleData,
  };
}

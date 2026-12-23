/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  ReceiptText,
  Settings,
  ShoppingCart,
  X,
} from 'lucide-react';
import { BillingView } from './components/BillingView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { InventoryView } from './components/InventoryView';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { InvoicesView } from './components/InvoicesView';
import { MovementsView } from './components/MovementsView';
import { OverviewView } from './components/OverviewView';
import { ProductFormModal } from './components/ProductFormModal';
import { SettingsView } from './components/SettingsView';
import { StockAdjustModal } from './components/StockAdjustModal';
import { ToastStack } from './components/ToastStack';
import { useShopStore } from './hooks/useShopStore';
import type { Invoice, NavView, Product, ToastMessage } from './types';
import { makeId } from './utils/format';

interface NavItem {
  id: NavView;
  label: string;
  pageTitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', pageTitle: 'Overview', icon: LayoutDashboard },
  { id: 'billing', label: 'Billing', pageTitle: 'Billing Counter', icon: ShoppingCart },
  { id: 'inventory', label: 'Stock Inventory', pageTitle: 'Stock Inventory', icon: Package },
  { id: 'invoices', label: 'Invoices', pageTitle: 'Invoices', icon: ReceiptText },
  { id: 'movements', label: 'Stock Movements', pageTitle: 'Stock Movements', icon: ArrowLeftRight },
  { id: 'settings', label: 'Settings', pageTitle: 'Settings', icon: Settings },
];

export default function App() {
  const {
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
  } = useShopStore();

  const [activeView, setActiveView] = useState<NavView>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [invoiceToVoid, setInvoiceToVoid] = useState<Invoice | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(db.products.map((p) => p.category))).sort(),
    [db.products],
  );

  const lowStockCount = useMemo(
    () => db.products.filter((p) => p.stock <= p.reorderLevel).length,
    [db.products],
  );

  const previewInvoice = useMemo(
    () => db.invoices.find((i) => i.id === previewInvoiceId) ?? null,
    [db.invoices, previewInvoiceId],
  );

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const handleNavigate = (view: NavView) => {
    setActiveView(view);
    setSidebarOpen(false);
  };

  const handleSaveProduct = (data: Omit<Product, 'id' | 'updatedAt'>, editingId?: string) => {
    if (editingId) {
      updateProduct(editingId, data);
      notify(`Updated ${data.name}.`, 'success');
    } else {
      addProduct(data);
      notify(`Added ${data.name} to inventory.`, 'success');
    }
    setProductModalOpen(false);
    setEditingProduct(null);
  };

  const handleConfirmDeleteProduct = () => {
    if (!productToDelete) return;
    deleteProduct(productToDelete.id);
    notify(`Removed ${productToDelete.name}.`, 'info');
    setProductToDelete(null);
  };

  const handleConfirmVoidInvoice = () => {
    if (!invoiceToVoid) return;
    voidInvoice(invoiceToVoid.id);
    notify(`Voided ${invoiceToVoid.invoiceNumber} and restored stock.`, 'info');
    setInvoiceToVoid(null);
  };

  const handleConfirmReset = () => {
    resetToSampleData();
    setResetConfirmOpen(false);
    notify('Sample shop data restored.', 'info');
  };

  const handlePrimaryAction = () => {
    if (activeView === 'inventory') {
      setEditingProduct(null);
      setProductModalOpen(true);
    } else {
      handleNavigate('billing');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A]">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[#E2E6EC] bg-white transition-transform duration-200 lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E2E6EC] px-5">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            LedgerDesk
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-[#64748B] hover:bg-[#F4F5F7] lg:hidden cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F766E]/10 text-[#0F766E]'
                    : 'text-[#475569] hover:bg-[#F4F5F7] hover:text-[#0F172A]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.id === 'inventory' && lowStockCount > 0 && (
                  <span className="font-mono text-[11px] font-medium text-[#B45309] tabular-nums">
                    {lowStockCount}
                  </span>
                )}
                {item.id === 'billing' && db.heldBills.length > 0 && (
                  <span className="font-mono text-[11px] font-medium text-[#0F766E] tabular-nums">
                    {db.heldBills.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E2E6EC] px-5 py-4 text-xs">
          <p className="truncate font-semibold text-[#0F172A]">{db.settings.shopName}</p>
          <p className="mt-0.5 truncate text-[#64748B]">{db.settings.phone}</p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E2E6EC] bg-white px-4 sm:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-[#475569] hover:bg-[#F4F5F7] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 truncate text-sm">
              <span className="hidden text-[#64748B] sm:inline whitespace-nowrap">
                {db.settings.shopName}
              </span>
              <span className="hidden text-[#CBD5E1] sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-[#0F172A]">{currentNav.pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center shrink-0">
            {activeView !== 'billing' && (
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {activeView === 'inventory' ? 'Add Product' : 'New Bill'}
              </button>
            )}
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 no-print">
          {activeView === 'overview' && (
            <OverviewView
              products={db.products}
              invoices={db.invoices}
              settings={db.settings}
              onNavigate={handleNavigate}
              onOpenInvoice={(inv) => setPreviewInvoiceId(inv.id)}
              onQuickRestock={(prod) => setAdjustingProduct(prod)}
            />
          )}

          {activeView === 'billing' && (
            <BillingView
              products={db.products}
              heldBills={db.heldBills}
              settings={db.settings}
              onCreateInvoice={createInvoice}
              onHoldBill={holdBill}
              onRemoveHeldBill={removeHeldBill}
              onInvoiceCreated={(inv) => setPreviewInvoiceId(inv.id)}
              onNotify={notify}
            />
          )}

          {activeView === 'inventory' && (
            <InventoryView
              products={db.products}
              settings={db.settings}
              onEditProduct={(prod) => {
                setEditingProduct(prod);
                setProductModalOpen(true);
              }}
              onAdjustStock={(prod) => setAdjustingProduct(prod)}
              onRequestDelete={(prod) => setProductToDelete(prod)}
              onNotify={notify}
            />
          )}

          {activeView === 'invoices' && (
            <InvoicesView
              invoices={db.invoices}
              settings={db.settings}
              onOpenInvoice={(inv) => setPreviewInvoiceId(inv.id)}
              onNotify={notify}
            />
          )}

          {activeView === 'movements' && (
            <MovementsView movements={db.movements} onNotify={notify} />
          )}

          {activeView === 'settings' && (
            <SettingsView
              db={db}
              onSaveSettings={updateSettings}
              onImportDatabase={importDatabase}
              onRequestReset={() => setResetConfirmOpen(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        existingCategories={categories}
        settings={db.settings}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
      />

      <StockAdjustModal
        product={adjustingProduct}
        onClose={() => setAdjustingProduct(null)}
        onConfirm={(input) => {
          adjustStock(input);
          notify(`Stock updated for ${adjustingProduct?.name ?? 'product'}.`, 'success');
          setAdjustingProduct(null);
        }}
      />

      <InvoicePreviewModal
        invoice={previewInvoice}
        settings={db.settings}
        onClose={() => setPreviewInvoiceId(null)}
        onMarkPaid={(invoiceId) => {
          markInvoicePaid(invoiceId);
          notify('Invoice marked as Paid.', 'success');
        }}
        onRequestVoid={(inv) => setInvoiceToVoid(inv)}
      />

      <ConfirmDialog
        open={productToDelete !== null}
        title="Delete Product"
        description={`Remove "${productToDelete?.name ?? ''}" (${productToDelete?.sku ?? ''}) from your inventory catalog? Past invoices will keep their saved line items.`}
        confirmLabel="Delete Product"
        destructive
        onConfirm={handleConfirmDeleteProduct}
        onCancel={() => setProductToDelete(null)}
      />

      <ConfirmDialog
        open={invoiceToVoid !== null}
        title="Void Invoice & Restore Stock"
        description={`Mark ${invoiceToVoid?.invoiceNumber ?? ''} as Void and return all billed item quantities back into stock? This creates Void Restore entries in the movement ledger.`}
        confirmLabel="Void Invoice"
        destructive
        onConfirm={handleConfirmVoidInvoice}
        onCancel={() => setInvoiceToVoid(null)}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset to Sample Shop Data"
        description="This will replace all current products, invoices, movements, and settings stored in this browser with the initial sample dataset."
        confirmLabel="Reset Data"
        destructive
        onConfirm={handleConfirmReset}
        onCancel={() => setResetConfirmOpen(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

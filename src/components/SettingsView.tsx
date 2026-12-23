import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { ShopDatabase, ShopSettings } from '../types';
import { downloadTextFile } from '../utils/format';

interface SettingsViewProps {
  db: ShopDatabase;
  onSaveSettings: (patch: Partial<ShopSettings>) => void;
  onImportDatabase: (data: ShopDatabase) => boolean;
  onRequestReset: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const CURRENCIES = ['$', '₹', '€', '£', 'A$', 'C$'];

export function SettingsView({
  db,
  onSaveSettings,
  onImportDatabase,
  onRequestReset,
  onNotify,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ShopSettings>(db.settings);

  useEffect(() => {
    setForm(db.settings);
  }, [db.settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      shopName: form.shopName.trim() || 'My Shop',
      defaultTaxRate: Math.min(100, Math.max(0, Number(form.defaultTaxRate) || 0)),
      nextInvoiceSequence: Math.max(1, Math.floor(Number(form.nextInvoiceSequence) || 1)),
    });
    onNotify('Shop settings saved.', 'success');
  };

  const handleExportBackup = () => {
    const json = JSON.stringify(db, null, 2);
    downloadTextFile(
      `ledgerdesk-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      'application/json',
    );
    onNotify('Full backup JSON downloaded.', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ShopDatabase;
        const ok = onImportDatabase(parsed);
        if (ok) {
          onNotify('Backup restored successfully.', 'success');
        } else {
          onNotify('Selected file is not a valid LedgerDesk backup.', 'error');
        }
      } catch {
        onNotify('Could not read JSON backup file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-[#E2E6EC] bg-white xl:col-span-2"
      >
        <div className="border-b border-[#E2E6EC] px-6 py-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Shop & Invoice Profile</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Details shown on printed A4 invoices and 80mm thermal receipts.
          </p>
        </div>

        <div className="space-y-4 px-6 py-5 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#334155]">Shop Name</label>
              <input
                type="text"
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Tax / GST Registration ID</label>
              <input
                type="text"
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#334155]">Store Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#334155]">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[#E2E6EC] pt-4 sm:grid-cols-3">
            <div>
              <label className="block font-medium text-[#334155]">Currency Symbol</label>
              <select
                value={form.currencySymbol}
                onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                {CURRENCIES.map((sym) => (
                  <option key={sym} value={sym}>
                    {sym}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Default Tax Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={form.defaultTaxRate}
                onChange={(e) =>
                  setForm({ ...form, defaultTaxRate: Number.parseFloat(e.target.value) || 0 })
                }
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Tax Mode</label>
              <select
                value={form.taxInclusive ? 'inclusive' : 'exclusive'}
                onChange={(e) =>
                  setForm({ ...form, taxInclusive: e.target.value === 'inclusive' })
                }
                className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              >
                <option value="exclusive">Add Tax at Billing</option>
                <option value="inclusive">Tax Included in Price</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-medium text-[#334155]">Invoice Prefix</label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-medium text-[#334155]">Next Invoice Sequence #</label>
              <input
                type="number"
                min="1"
                step="1"
                value={form.nextInvoiceSequence}
                onChange={(e) =>
                  setForm({
                    ...form,
                    nextInvoiceSequence: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                  })
                }
                className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#334155]">Receipt Footer Message</label>
            <textarea
              rows={2}
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[#E2E6EC] bg-[#F8FAFC] px-6 py-3.5">
          <button
            type="submit"
            className="rounded-md bg-[#0F766E] px-5 py-2 text-xs font-semibold text-white hover:bg-[#115E59] cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Local storage backup panel */}
      <div className="space-y-4">
        <div className="rounded-lg border border-[#E2E6EC] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#0F172A]">Local Data & Backup</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
            All products, invoices, and stock movements are stored locally in this browser.
            Export a JSON backup regularly to keep a safe copy or move to another computer.
          </p>

          <dl className="mt-4 divide-y divide-[#E2E6EC] border-y border-[#E2E6EC] text-xs">
            <div className="flex justify-between py-2">
              <dt className="text-[#64748B]">Products</dt>
              <dd className="font-mono font-medium tabular-nums text-[#0F172A]">
                {db.products.length}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#64748B]">Invoices</dt>
              <dd className="font-mono font-medium tabular-nums text-[#0F172A]">
                {db.invoices.length}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#64748B]">Stock Movements</dt>
              <dd className="font-mono font-medium tabular-nums text-[#0F172A]">
                {db.movements.length}
              </dd>
            </div>
          </dl>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup (JSON)
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Backup (JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        <div className="rounded-lg border border-[#E2E6EC] bg-white p-6">
          <h2 className="text-sm font-semibold text-[#0F172A]">Reset Sample Data</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#475569]">
            Restores the initial sample catalog, invoices, and stock movements. This overwrites
            your current local records.
          </p>
          <button
            type="button"
            onClick={onRequestReset}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-[#FECACA] bg-white px-4 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Sample Shop
          </button>
        </div>
      </div>
    </div>
  );
}

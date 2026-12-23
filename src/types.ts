export type NavView =
  | 'overview'
  | 'billing'
  | 'inventory'
  | 'invoices'
  | 'movements'
  | 'settings';

export type PaymentMethod = 'Cash' | 'Card' | 'UPI' | 'Credit';

export type InvoiceStatus = 'Paid' | 'Pending' | 'Void';

export type MovementType =
  | 'Sale'
  | 'Restock'
  | 'Return'
  | 'Damage'
  | 'Audit'
  | 'Void Restore';

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  taxRate: number; // percentage, e.g., 18
  stock: number;
  reorderLevel: number;
  supplier: string;
  updatedAt: string;
}

export interface InvoiceItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  discountPercent: number;
  taxRate: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTax: number;
  lineTotal: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  items: InvoiceItem[];
  subtotal: number;
  itemDiscounts: number;
  billDiscountType: 'flat' | 'percent';
  billDiscountValue: number;
  billDiscountAmount: number;
  taxInclusive: boolean;
  taxTotal: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  changeDue: number;
  status: InvoiceStatus;
  notes: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  type: MovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reference: string;
  note: string;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  discountPercent: number;
}

export interface HeldBill {
  id: string;
  label: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  items: CartItem[];
  billDiscountType: 'flat' | 'percent';
  billDiscountValue: number;
  notes: string;
}

export interface ShopSettings {
  shopName: string;
  address: string;
  phone: string;
  email: string;
  taxId: string;
  currencySymbol: string;
  defaultTaxRate: number;
  taxInclusive: boolean;
  invoicePrefix: string;
  nextInvoiceSequence: number;
  receiptFooter: string;
}

export interface ShopDatabase {
  version: number;
  products: Product[];
  invoices: Invoice[];
  movements: StockMovement[];
  heldBills: HeldBill[];
  settings: ShopSettings;
}

export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export const PRODUCT_CATEGORIES = [
  'Sembako',
  'Minuman',
  'Mie & Instan',
  'Gas & Galon',
  'Sabun/Kebersihan',
  'Alat & Listrik',
  'Lainnya',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = [
  'pcs',
  'kg',
  'liter',
  'renteng',
  'dus',
  'tabung',
  'meter',
  'roll',
  'set',
  'pak',
  'botol',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export type PriceMode = 'eceran' | 'grosir';
export type PaymentMethod = 'cash' | 'qris' | 'kasbon';
export type DiscountType = 'nominal' | 'percent';
export type TransactionStatus = 'completed' | 'void';
export type DebtStatus = 'unpaid' | 'partial' | 'paid';

export type NavTab = 'pos' | 'inventory' | 'debts' | 'reports' | 'settings';

export type MascotMood =
  | 'idle'
  | 'empty_cart'
  | 'low_stock'
  | 'success'
  | 'debt_alert';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  cost_price: number;
  sell_price: number;
  stock: number;
  min_stock: number;
  custom_unit_name?: string;
  custom_unit_factor?: number;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  product: Product;
  qty: number;
  price_mode?: PriceMode;
  unit_label?: string;
  unit_multiplier?: number;
  unit_price?: number;
  manual_price_override?: boolean;
}

export interface TransactionItem {
  id: string;
  transaction_id: string;
  product_id: string | null;
  product_name: string;
  unit: string;
  qty: number;
  cost_price: number;
  sell_price: number;
  subtotal: number;
}

export interface Transaction {
  id: string;
  invoice_no: string;
  subtotal: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  total: number;
  total_cost: number;
  profit: number;
  payment_method: PaymentMethod;
  amount_paid: number;
  change_amount: number;
  customer_name: string;
  status: TransactionStatus;
  note?: string;
  created_at: string;
  items: TransactionItem[];
}

export interface RestockLog {
  id: string;
  product_id: string | null;
  product_name: string;
  qty_added: number;
  unit_cost: number;
  total_cost: number;
  source: 'web' | 'telegram';
  note: string;
  created_at: string;
}

export interface DebtPayment {
  id: string;
  amount: number;
  method: 'cash' | 'qris';
  note: string;
  paid_at: string;
}

export interface DebtRecord {
  id: string;
  customer_name: string;
  transaction_id: string | null;
  invoice_no: string;
  original_amount: number;
  paid_amount: number;
  remaining_amount: number;
  status: DebtStatus;
  items_summary: string;
  payments: DebtPayment[];
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  id: string;
  store_name: string;
  address: string;
  phone: string;
  receipt_footer: string;
  telegram_enabled: boolean;
  updated_at: string;
}

export interface BackupPayload {
  app: 'ilyasviel_pos';
  version: number;
  exported_at: string;
  products: Product[];
  transactions: Transaction[];
  restock_logs: RestockLog[];
  debts: DebtRecord[];
  settings: StoreSettings;
}

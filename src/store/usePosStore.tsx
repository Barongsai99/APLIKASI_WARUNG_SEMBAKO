import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  BackupPayload,
  CartItem,
  DebtPayment,
  DebtRecord,
  DiscountType,
  PaymentMethod,
  Product,
  RestockLog,
  StoreSettings,
  Transaction,
  TransactionItem,
} from '../types';
import { generateId, generateInvoiceNo } from '../lib/format';
import { createSeedProducts, DEFAULT_SETTINGS } from '../lib/seedData';
import { localCache } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { canSyncToCloud, isSyncPaused, setSyncPaused as persistSyncPaused } from '../lib/syncControl';
import { sendTelegramNotify } from '../lib/telegram';
import { calculateRestockAddition } from '../lib/unitConversion';

export type SyncMode = 'cloud' | 'local' | 'syncing' | 'error' | 'paused';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'warning' | 'error' | 'info';
}

interface CheckoutInput {
  items: CartItem[];
  discountType: DiscountType;
  discountValue: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  customerName?: string;
  note?: string;
}

interface PosContextValue {
  products: Product[];
  transactions: Transaction[];
  restockLogs: RestockLog[];
  debts: DebtRecord[];
  settings: StoreSettings;
  syncMode: SyncMode;
  syncPaused: boolean;
  setSyncPaused: (paused: boolean) => void;
  syncError: string | null;
  loading: boolean;
  mascotFlash: { text: string; until: number } | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (text: string, variant?: ToastMessage['variant']) => void;
  refreshFromCloud: () => Promise<void>;
  addProduct: (input: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => Promise<Product>;
  updateProduct: (id: string, input: Partial<Omit<Product, 'id' | 'created_at' | 'updated_at'>>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  restockProduct: (input: {
    productId: string;
    qtyAdded: number;
    unitCost: number;
    unitMultiplier?: number;
    unitLabel?: string;
    note?: string;
  }) => Promise<void>;
  completeTransaction: (input: CheckoutInput) => Promise<Transaction>;
  voidTransaction: (txId: string) => Promise<void>;
  payDebt: (input: {
    debtId: string;
    amount: number;
    method: 'cash' | 'qris';
    note?: string;
  }) => Promise<void>;
  updateSettings: (input: Partial<StoreSettings>) => Promise<void>;
  loadDemoData: (replace?: boolean) => Promise<void>;
  importBackup: (backup: BackupPayload) => Promise<void>;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [restockLogs, setRestockLogs] = useState<RestockLog[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [syncPaused, setSyncPausedState] = useState<boolean>(() => isSyncPaused());
  const [syncMode, setSyncMode] = useState<SyncMode>(
    !isSupabaseConfigured ? 'local' : isSyncPaused() ? 'paused' : 'syncing'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const setSyncPaused = useCallback((paused: boolean) => {
    persistSyncPaused(paused);
    setSyncPausedState(paused);
    setSyncMode(!isSupabaseConfigured ? 'local' : paused ? 'paused' : 'syncing');
  }, []);

  const [loading, setLoading] = useState<boolean>(true);
  const [mascotFlash, setMascotFlash] = useState<{ text: string; until: number } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'info') => {
      const id = generateId();
      setToasts((prev) => [...prev.slice(-3), { id, text, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const flashMascot = useCallback((text: string, durationMs = 5000) => {
    const until = Date.now() + durationMs;
    setMascotFlash({ text, until });
    window.setTimeout(() => {
      setMascotFlash((prev) => (prev && prev.until <= Date.now() ? null : prev));
    }, durationMs + 100);
  }, []);

  // Persist changes to localStorage continuously
  useEffect(() => {
    if (!loading) localCache.setProducts(products);
  }, [products, loading]);

  useEffect(() => {
    if (!loading) localCache.setTransactions(transactions);
  }, [transactions, loading]);

  useEffect(() => {
    if (!loading) localCache.setRestockLogs(restockLogs);
  }, [restockLogs, loading]);

  useEffect(() => {
    if (!loading) localCache.setDebts(debts);
  }, [debts, loading]);

  useEffect(() => {
    if (!loading) localCache.setSettings(settings);
  }, [settings, loading]);

  const loadFromLocal = useCallback(() => {
    let cachedProducts = localCache.getProducts();
    const cachedTransactions = localCache.getTransactions();
    const cachedRestocks = localCache.getRestockLogs();
    const cachedDebts = localCache.getDebts();
    const cachedSettings = localCache.getSettings();

    // Auto-seed demo products on first visit so UI feels alive right away
    if (cachedProducts.length === 0) {
      cachedProducts = createSeedProducts();
      localCache.setProducts(cachedProducts);
    }

    setProducts(cachedProducts);
    setTransactions(cachedTransactions);
    setRestockLogs(cachedRestocks);
    setDebts(cachedDebts);
    setSettings(cachedSettings);
  }, []);

  const refreshFromCloud = useCallback(async () => {
    if (!supabase) {
      loadFromLocal();
      setSyncMode('local');
      setSyncError(null);
      setLoading(false);
      return;
    }

    if (!canSyncToCloud()) {
      setSyncMode('paused');
      setSyncError(null);
      return;
    }
    setSyncMode('syncing');
    setSyncError(null);

    try {
      const [prodRes, txRes, itemRes, restockRes, debtRes, settingRes] =
        await Promise.all([
          supabase.from('products').select('*').order('name', { ascending: true }),
          supabase
            .from('transactions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(500),
          supabase.from('transaction_items').select('*'),
          supabase
            .from('restock_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200),
          supabase.from('debts').select('*').order('created_at', { ascending: false }),
          supabase.from('settings').select('*').eq('id', 'default').maybeSingle(),
        ]);

      if (prodRes.error) throw prodRes.error;
      if (txRes.error) throw txRes.error;
      if (itemRes.error) throw itemRes.error;
      if (restockRes.error) throw restockRes.error;
      if (debtRes.error) throw debtRes.error;

      const itemsByTx = new Map<string, TransactionItem[]>();
      for (const raw of itemRes.data || []) {
        const item: TransactionItem = {
          id: raw.id,
          transaction_id: raw.transaction_id,
          product_id: raw.product_id,
          product_name: raw.product_name,
          unit: raw.unit,
          qty: Number(raw.qty),
          cost_price: Number(raw.cost_price),
          sell_price: Number(raw.sell_price),
          subtotal: Number(raw.subtotal),
        };
        const arr = itemsByTx.get(item.transaction_id) || [];
        arr.push(item);
        itemsByTx.set(item.transaction_id, arr);
      }

      const loadedProducts: Product[] = (prodRes.data || []).map((p) => ({
        ...p,
        cost_price: Number(p.cost_price),
        sell_price: Number(p.sell_price),
        stock: Number(p.stock),
        min_stock: Number(p.min_stock),
      }));

      const loadedTx: Transaction[] = (txRes.data || []).map((t) => ({
        ...t,
        subtotal: Number(t.subtotal),
        discount_value: Number(t.discount_value),
        discount_amount: Number(t.discount_amount),
        total: Number(t.total),
        total_cost: Number(t.total_cost),
        profit: Number(t.profit),
        amount_paid: Number(t.amount_paid),
        change_amount: Number(t.change_amount),
        items: itemsByTx.get(t.id) || [],
      }));

      const loadedRestocks: RestockLog[] = (restockRes.data || []).map((r) => ({
        ...r,
        qty_added: Number(r.qty_added),
        unit_cost: Number(r.unit_cost),
        total_cost: Number(r.total_cost),
      }));

      const loadedDebts: DebtRecord[] = (debtRes.data || []).map((d) => ({
        ...d,
        original_amount: Number(d.original_amount),
        paid_amount: Number(d.paid_amount),
        remaining_amount: Number(d.remaining_amount),
        payments: Array.isArray(d.payments) ? (d.payments as DebtPayment[]) : [],
      }));

      setProducts(loadedProducts);
      setTransactions(loadedTx);
      setRestockLogs(loadedRestocks);
      setDebts(loadedDebts);
      if (settingRes.data) {
        setSettings(settingRes.data as StoreSettings);
      } else {
        setSettings(DEFAULT_SETTINGS);
      }
      setSyncMode('cloud');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal sinkronisasi ke Supabase';
      setSyncError(msg);
      setSyncMode('error');
      loadFromLocal();
      pushToast('Mode offline aktif (menggunakan cache lokal).', 'warning');
    } finally {
      setLoading(false);
    }
  }, [loadFromLocal, pushToast]);

  useEffect(() => {
    refreshFromCloud();
  }, [refreshFromCloud]);

  const addProduct = useCallback(
    async (input: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => {
      const now = new Date().toISOString();
      const newProduct: Product = {
        ...input,
        id: generateId(),
        created_at: now,
        updated_at: now,
      };
      setProducts((prev) =>
        [...prev, newProduct].sort((a, b) => a.name.localeCompare(b.name))
      );
      if (supabase && canSyncToCloud()) {
        const { error } = await supabase.from('products').insert(newProduct);
        if (error) {
          pushToast(`Tersimpan lokal (cloud error: ${error.message})`, 'warning');
        }
      }
      pushToast(`Produk "${newProduct.name}" ditambahkan!`, 'success');
      return newProduct;
    },
    [pushToast]
  );

  const updateProduct = useCallback(
    async (
      id: string,
      input: Partial<Omit<Product, 'id' | 'created_at' | 'updated_at'>>
    ) => {
      const now = new Date().toISOString();
      setProducts((prev) =>
        prev
          .map((p) => (p.id === id ? { ...p, ...input, updated_at: now } : p))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      if (supabase && canSyncToCloud()) {
        const { error } = await supabase
          .from('products')
          .update({ ...input, updated_at: now })
          .eq('id', id);
        if (error) {
          pushToast(`Update lokal (cloud error: ${error.message})`, 'warning');
        }
      }
      pushToast('Data produk diperbarui.', 'success');
    },
    [pushToast]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      if (supabase && canSyncToCloud()) {
        const { error } = await supabase.from('products').delete().eq('id', id);
        if (error) {
          pushToast(`Dihapus lokal (cloud error: ${error.message})`, 'warning');
        }
      }
      pushToast('Produk dihapus.', 'info');
    },
    [pushToast]
  );

  const restockProduct = useCallback(
    async ({
      productId,
      qtyAdded,
      unitCost,
      unitMultiplier = 1,
      unitLabel,
      note = '',
    }: {
      productId: string;
      qtyAdded: number;
      unitCost: number;
      unitMultiplier?: number;
      unitLabel?: string;
      note?: string;
    }) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;

      const now = new Date().toISOString();
      const totalCost = unitCost * qtyAdded;
      const addedStock = calculateRestockAddition(qtyAdded, unitMultiplier);
      const newStock = Number((Number(product.stock || 0) + addedStock).toFixed(4));
      const finalNote = unitLabel && unitMultiplier !== 1
        ? `[${qtyAdded} ${unitLabel} x${unitMultiplier}] ${note}`.trim()
        : note;

      const log: RestockLog = {
        id: generateId(),
        product_id: product.id,
        product_name: product.name,
        qty_added: qtyAdded,
        unit_cost: unitCost,
        total_cost: totalCost,
        source: 'web',
        note: finalNote,
        created_at: now,
      };

      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, stock: newStock, cost_price: unitCost, updated_at: now }
            : p
        )
      );
      setRestockLogs((prev) => [log, ...prev]);

      if (supabase && canSyncToCloud()) {
        await supabase
          .from('products')
          .update({ stock: newStock, cost_price: unitCost, updated_at: now })
          .eq('id', productId);
        await supabase.from('restock_logs').insert(log);
      }

      pushToast(`Restock ${product.name} (+${qtyAdded}) berhasil!`, 'success');

      if (settings.telegram_enabled) {
        sendTelegramNotify({
          type: 'restock',
          storeName: settings.store_name,
          productName: product.name,
          qtyAdded,
          unit: product.unit,
          newStock,
          unitCost,
          totalCost,
          note,
        }).catch(() => {});
      }
    },
    [products, settings, flashMascot, pushToast]
  );

  const completeTransaction = useCallback(
    async ({
      items,
      discountType,
      discountValue,
      paymentMethod,
      amountPaid,
      customerName = '',
      note = '',
    }: CheckoutInput): Promise<Transaction> => {
      const now = new Date().toISOString();
      const txId = generateId();
      const invoiceNo = generateInvoiceNo();

      const subtotal = items.reduce(
        (sum, it) => sum + it.product.sell_price * it.qty,
        0
      );
      const rawDiscount =
        discountType === 'percent'
          ? Math.round((subtotal * Math.max(0, Math.min(100, discountValue))) / 100)
          : Math.max(0, Math.round(discountValue));
      const discountAmount = Math.min(subtotal, rawDiscount);
      const total = Math.max(0, subtotal - discountAmount);
      const totalCost = items.reduce(
        (sum, it) => sum + it.product.cost_price * it.qty,
        0
      );
      const profit = total - totalCost;

      const finalPaid =
        paymentMethod === 'cash'
          ? amountPaid
          : paymentMethod === 'qris'
          ? total
          : 0;
      const changeAmount =
        paymentMethod === 'cash' ? Math.max(0, finalPaid - total) : 0;

      const txItems: TransactionItem[] = items.map((it) => ({
        id: generateId(),
        transaction_id: txId,
        product_id: it.product.id,
        product_name: it.product.name,
        unit: it.product.unit,
        qty: it.qty,
        cost_price: it.product.cost_price,
        sell_price: it.product.sell_price,
        subtotal: it.product.sell_price * it.qty,
      }));

      const tx: Transaction = {
        id: txId,
        invoice_no: invoiceNo,
        subtotal,
        discount_type: discountType,
        discount_value: discountValue,
        discount_amount: discountAmount,
        total,
        total_cost: totalCost,
        profit,
        payment_method: paymentMethod,
        amount_paid: finalPaid,
        change_amount: changeAmount,
        customer_name: customerName.trim(),
        status: 'completed',
        note,
        created_at: now,
        items: txItems,
      };

      // Update product stocks locally & track low-stock warnings
      const qtyMap = new Map<string, number>();
      for (const it of items) {
        qtyMap.set(it.product.id, (qtyMap.get(it.product.id) || 0) + it.qty);
      }

      const lowStockProducts: Array<{
        name: string;
        stock: number;
        minStock: number;
        unit: string;
      }> = [];
      const updatedStockPairs: Array<{ id: string; stock: number }> = [];

      setProducts((prev) =>
        prev.map((p) => {
          const sold = qtyMap.get(p.id);
          if (!sold) return p;
          const nextStock = Math.max(0, p.stock - sold);
          updatedStockPairs.push({ id: p.id, stock: nextStock });
          if (nextStock <= p.min_stock) {
            lowStockProducts.push({
              name: p.name,
              stock: nextStock,
              minStock: p.min_stock,
              unit: p.unit,
            });
          }
          return { ...p, stock: nextStock, updated_at: now };
        })
      );

      setTransactions((prev) => [tx, ...prev]);

      // Create debt record if payment method is kasbon
      let newDebt: DebtRecord | null = null;
      if (paymentMethod === 'kasbon') {
        const itemsSummary = items
          .map((it) => `${it.product.name} x${it.qty}`)
          .join(', ');
        newDebt = {
          id: generateId(),
          customer_name: customerName.trim() || 'Pelanggan',
          transaction_id: txId,
          invoice_no: invoiceNo,
          original_amount: total,
          paid_amount: 0,
          remaining_amount: total,
          status: 'unpaid',
          items_summary: itemsSummary,
          payments: [],
          created_at: now,
          updated_at: now,
        };
        setDebts((prev) => [newDebt!, ...prev]);
      }

      // Sync to Supabase (best-effort)
      if (supabase && canSyncToCloud()) {
        try {
          const { items: _omit, ...txHeader } = tx;
          await supabase.from('transactions').insert(txHeader);
          if (txItems.length > 0) {
            await supabase.from('transaction_items').insert(txItems);
          }
          for (const pair of updatedStockPairs) {
            await supabase
              .from('products')
              .update({ stock: pair.stock, updated_at: now })
              .eq('id', pair.id);
          }
          if (newDebt) {
            await supabase.from('debts').insert(newDebt);
          }
        } catch (err) {
          console.warn('Supabase sync warning:', err);
          pushToast('Transaksi tersimpan lokal (cek koneksi cloud).', 'warning');
        }
      }

      flashMascot('YES! Transaksi sukses! Makin laris manis ya Bos!');
      pushToast(`Transaksi ${invoiceNo} berhasil disimpan!`, 'success');

      // Send Telegram notification (non-blocking)
      if (settings.telegram_enabled) {
        sendTelegramNotify({
          type: 'transaction',
          storeName: settings.store_name,
          invoiceNo,
          items: txItems.map((it) => ({
            name: it.product_name,
            qty: it.qty,
            unit: it.unit,
            subtotal: it.subtotal,
          })),
          subtotal,
          discountAmount,
          total,
          paymentMethod,
          amountPaid: finalPaid,
          changeAmount,
          customerName: tx.customer_name,
          lowStockProducts,
        }).catch(() => {});
      }

      return tx;
    },
    [settings, flashMascot, pushToast]
  );

  const voidTransaction = useCallback(
    async (txId: string) => {
      const target = transactions.find((t) => t.id === txId);
      if (!target || target.status === 'void') return;

      const now = new Date().toISOString();
      setTransactions((prev) =>
        prev.map((t) => (t.id === txId ? { ...t, status: 'void' } : t))
      );

      // Restore stock
      const restoreMap = new Map<string, number>();
      for (const it of target.items) {
        if (it.product_id) {
          restoreMap.set(
            it.product_id,
            (restoreMap.get(it.product_id) || 0) + it.qty
          );
        }
      }
      const restoredPairs: Array<{ id: string; stock: number }> = [];
      setProducts((prev) =>
        prev.map((p) => {
          const addBack = restoreMap.get(p.id);
          if (!addBack) return p;
          const nextStock = p.stock + addBack;
          restoredPairs.push({ id: p.id, stock: nextStock });
          return { ...p, stock: nextStock, updated_at: now };
        })
      );

      // Remove linked unpaid debt if kasbon was voided
      if (target.payment_method === 'kasbon') {
        setDebts((prev) => prev.filter((d) => d.transaction_id !== txId));
      }

      if (supabase && canSyncToCloud()) {
        await supabase
          .from('transactions')
          .update({ status: 'void' })
          .eq('id', txId);
        for (const pair of restoredPairs) {
          await supabase
            .from('products')
            .update({ stock: pair.stock, updated_at: now })
            .eq('id', pair.id);
        }
        if (target.payment_method === 'kasbon') {
          await supabase.from('debts').delete().eq('transaction_id', txId);
        }
      }

      pushToast(
        `Transaksi ${target.invoice_no} dibatalkan & stok dikembalikan.`,
        'info'
      );
    },
    [transactions, pushToast]
  );

  const payDebt = useCallback(
    async ({
      debtId,
      amount,
      method,
      note = '',
    }: {
      debtId: string;
      amount: number;
      method: 'cash' | 'qris';
      note?: string;
    }) => {
      const target = debts.find((d) => d.id === debtId);
      if (!target) return;

      const payAmount = Math.min(Math.max(1, amount), target.remaining_amount);
      const now = new Date().toISOString();
      const payment: DebtPayment = {
        id: generateId(),
        amount: payAmount,
        method,
        note,
        paid_at: now,
      };
      const newPaid = target.paid_amount + payAmount;
      const newRemaining = Math.max(0, target.original_amount - newPaid);
      const newStatus = newRemaining <= 0 ? 'paid' : 'partial';
      const nextPayments = [...target.payments, payment];

      setDebts((prev) =>
        prev.map((d) =>
          d.id === debtId
            ? {
                ...d,
                paid_amount: newPaid,
                remaining_amount: newRemaining,
                status: newStatus,
                payments: nextPayments,
                updated_at: now,
              }
            : d
        )
      );

      if (supabase && canSyncToCloud()) {
        await supabase
          .from('debts')
          .update({
            paid_amount: newPaid,
            remaining_amount: newRemaining,
            status: newStatus,
            payments: nextPayments,
            updated_at: now,
          })
          .eq('id', debtId);
      }

      flashMascot(
        newStatus === 'paid'
          ? `Alhamdulillah! Kasbon ${target.customer_name} LUNAS!`
          : `Cicilan kasbon ${target.customer_name} dicatat!`
      );
      pushToast(
        newStatus === 'paid'
          ? `Kasbon ${target.customer_name} LUNAS!`
          : `Pembayaran kasbon dicatat.`,
        'success'
      );
    },
    [debts, flashMascot, pushToast]
  );

  const updateSettings = useCallback(
    async (input: Partial<StoreSettings>) => {
      const now = new Date().toISOString();
      const next: StoreSettings = {
        ...settings,
        ...input,
        id: 'default',
        updated_at: now,
      };
      setSettings(next);
      if (supabase && canSyncToCloud()) {
        const { error } = await supabase.from('settings').upsert(next);
        if (error) {
          pushToast(`Disimpan lokal (cloud error: ${error.message})`, 'warning');
        }
      }
      pushToast('Pengaturan warung disimpan!', 'success');
    },
    [settings, pushToast]
  );

  const loadDemoData = useCallback(
    async (replace = false) => {
      const seeds = createSeedProducts();
      if (replace) {
        setProducts(seeds);
      } else {
        setProducts((prev) => {
          const existingNames = new Set(prev.map((p) => p.name.toLowerCase()));
          const additions = seeds.filter(
            (s) => !existingNames.has(s.name.toLowerCase())
          );
          return [...prev, ...additions].sort((a, b) =>
            a.name.localeCompare(b.name)
          );
        });
      }
      if (supabase && canSyncToCloud()) {
        if (replace) {
          await supabase.from('products').insert(seeds);
        } else {
          const { data: existing } = await supabase.from('products').select('name');
          const names = new Set(
            (existing || []).map((e) => String(e.name).toLowerCase())
          );
          const additions = seeds.filter(
            (s) => !names.has(s.name.toLowerCase())
          );
          if (additions.length > 0) {
            await supabase.from('products').insert(additions);
          }
        }
      }
      flashMascot('15 produk warung sembako demo siap dijual!');
      pushToast('Data produk demo berhasil dimuat!', 'success');
    },
    [flashMascot, pushToast]
  );

  const importBackup = useCallback(
    async (backup: BackupPayload) => {
      setProducts(backup.products);
      setTransactions(backup.transactions);
      setRestockLogs(backup.restock_logs);
      setDebts(backup.debts);
      setSettings(backup.settings);

      if (supabase && canSyncToCloud()) {
        try {
          if (backup.products.length > 0) {
            await supabase.from('products').upsert(backup.products);
          }
          if (backup.settings) {
            await supabase.from('settings').upsert(backup.settings);
          }
        } catch (err) {
          console.warn('Partial cloud import error:', err);
        }
      }
      pushToast('Backup JSON berhasil di-restore!', 'success');
    },
    [pushToast]
  );

  const value = useMemo<PosContextValue>(
    () => ({
      products,
      transactions,
      restockLogs,
      debts,
      settings,
      syncMode,
      syncPaused,
      setSyncPaused,
      syncError,
      loading,
      mascotFlash,
      toasts,
      dismissToast,
      pushToast,
      refreshFromCloud,
      addProduct,
      updateProduct,
      deleteProduct,
      restockProduct,
      completeTransaction,
      voidTransaction,
      payDebt,
      updateSettings,
      loadDemoData,
      importBackup,
    }),
    [
      products,
      transactions,
      restockLogs,
      debts,
      settings,
      syncMode,
      syncPaused,
      setSyncPaused,
      syncError,
      loading,
      mascotFlash,
      toasts,
      dismissToast,
      pushToast,
      refreshFromCloud,
      addProduct,
      updateProduct,
      deleteProduct,
      restockProduct,
      completeTransaction,
      voidTransaction,
      payDebt,
      updateSettings,
      loadDemoData,
      importBackup,
    ]
  );

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePosStore(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePosStore must be used inside PosProvider');
  return ctx;
}

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  Minus,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  type CartItem,
  type DiscountType,
  type PaymentMethod,
  type PriceMode,
  type Transaction,
} from '../types';
import { getQrisImage } from '../utils/qrisStorage';
import { formatRupiah } from '../lib/format';
import { calculateStockDeduction, getQuickUnitPresets } from '../lib/unitConversion';
import { usePosStore } from '../store/usePosStore';
import { StockBadge } from '../components/comic/ComicUI';
import { ReceiptModal } from '../components/pos/ReceiptModal';

const QUICK_CASH = [10000, 20000, 50000, 100000];

const CATEGORY_COLORS: Record<string, string> = {
  Sembako: 'bg-comic-yellow',
  Minuman: 'bg-comic-blue',
  'Mie & Instan': 'bg-comic-orange',
  'Gas & Galon': 'bg-comic-green',
  'Sabun/Kebersihan': 'bg-comic-purple',
  'Alat & Listrik': 'bg-amber-200',
  Lainnya: 'bg-white',
};

interface PosPageProps {
  onCartCountChange?: (count: number) => void;
}

function getEffectiveUnitPrice(item: CartItem): number {
  if (typeof item.unit_price === 'number' && Number.isFinite(item.unit_price) && item.unit_price >= 0) {
    return item.unit_price;
  }
  const mult = item.unit_multiplier ?? 1;
  return Math.round(item.product.sell_price * mult);
}

export function PosPage({ onCartCountChange }: PosPageProps) {
  const { products, debts, completeTransaction, pushToast } = usePosStore();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('nominal');
  const [discountInput, setDiscountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cashPaidInput, setCashPaidInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [qrisPreview, setQrisPreview] = useState('/qris-warung.png');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [latestReceipt, setLatestReceipt] = useState<Transaction | null>(null);

  const existingCustomers = useMemo(() => {
    const names = new Set<string>();
    for (const d of debts) {
      if (d.customer_name) names.add(d.customer_name);
    }
    return Array.from(names).sort();
  }, [debts]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = activeCategory === 'Semua' || p.category === activeCategory;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [products, search, activeCategory]);

  const totalItemsInCart = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  React.useEffect(() => {
    onCartCountChange?.(totalItemsInCart);
  }, [totalItemsInCart, onCartCountChange]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + getEffectiveUnitPrice(item) * item.qty, 0),
    [cart]
  );

  const discountValue = Number(discountInput) || 0;
  const discountAmount = useMemo(() => {
    if (discountValue <= 0) return 0;
    const raw =
      discountType === 'percent'
        ? Math.round((subtotal * Math.min(100, discountValue)) / 100)
        : Math.round(discountValue);
    return Math.min(subtotal, raw);
  }, [subtotal, discountType, discountValue]);

  const grandTotal = Math.max(0, subtotal - discountAmount);
  const cashPaid = Number(cashPaidInput) || 0;
  const changeAmount = Math.max(0, cashPaid - grandTotal);

  const addToCart = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    if (product.stock <= 0) {
      pushToast(`Stok ${product.name} habis! Restock dulu ya.`, 'warning');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((it) => it.product.id === product.id);
      if (existing) {
        const nextMult = existing.unit_multiplier ?? 1;
        const nextDeduct = calculateStockDeduction(existing.qty + 1, nextMult);
        if (nextDeduct > product.stock) {
          pushToast(`Maksimal stok ${product.name}: ${product.stock} ${product.unit}`, 'warning');
          return prev;
        }
        return prev.map((it) =>
          it.product.id === product.id
            ? { ...it, product, qty: it.qty + 1 }
            : it
        );
      }
      return [
        ...prev,
        {
          product,
          qty: 1,
          price_mode: 'eceran',
          unit_label: product.unit,
          unit_multiplier: 1,
          unit_price: product.sell_price,
          manual_price_override: false,
        },
      ];
    });
  };

  const updateQty = (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((it) => it.product.id !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    const maxStock = product ? product.stock : 9999;
    setCart((prev) =>
      prev.map((it) => {
        if (it.product.id !== productId) return it;
        const mult = it.unit_multiplier ?? 1;
        const maxQtyInUnit = Math.max(0.01, maxStock / Math.max(0.0001, mult));
        const clamped = Math.min(nextQty, maxQtyInUnit);
        if (nextQty > maxQtyInUnit) {
          pushToast(`Stok tersisa ${maxStock} ${product?.unit || ''}.`, 'warning');
        }
        return { ...it, qty: clamped };
      })
    );
  };

  const setCartPriceMode = (productId: string, mode: PriceMode) => {
    setCart((prev) =>
      prev.map((it) => {
        if (it.product.id !== productId) return it;
        const mult = it.unit_multiplier ?? 1;
        const defaultPrice =
          mode === 'grosir'
            ? Math.round(it.product.sell_price * mult * 0.92)
            : Math.round(it.product.sell_price * mult);
        return {
          ...it,
          price_mode: mode,
          unit_price: it.manual_price_override ? it.unit_price : defaultPrice,
        };
      })
    );
  };

  const setCartPresetUnit = (productId: string, label: string, mult: number) => {
    setCart((prev) =>
      prev.map((it) => {
        if (it.product.id !== productId) return it;
        const mode = it.price_mode ?? 'eceran';
        const defaultPrice =
          mode === 'grosir'
            ? Math.round(it.product.sell_price * mult * 0.92)
            : Math.round(it.product.sell_price * mult);
        return {
          ...it,
          unit_label: label,
          unit_multiplier: mult,
          unit_price: it.manual_price_override ? it.unit_price : defaultPrice,
        };
      })
    );
  };

  const setCartManualPrice = (productId: string, price: number) => {
    const clean = Math.max(0, Math.round(Number.isFinite(price) ? price : 0));
    setCart((prev) =>
      prev.map((it) =>
        it.product.id === productId
          ? { ...it, unit_price: clean, manual_price_override: true }
          : it
      )
    );
  };

  const resetCartPrice = (productId: string) => {
    setCart((prev) =>
      prev.map((it) => {
        if (it.product.id !== productId) return it;
        const mult = it.unit_multiplier ?? 1;
        const mode = it.price_mode ?? 'eceran';
        const defaultPrice =
          mode === 'grosir'
            ? Math.round(it.product.sell_price * mult * 0.92)
            : Math.round(it.product.sell_price * mult);
        return {
          ...it,
          unit_price: defaultPrice,
          manual_price_override: false,
        };
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setDiscountInput('');
    setCashPaidInput('');
    setCustomerName('');
  };

  const executeCheckout = async () => {
    setSubmitting(true);
    try {
      const preparedItems: CartItem[] = cart.map((it) => {
        const mult = it.unit_multiplier ?? 1;
        const unitPrice = getEffectiveUnitPrice(it);
        const label = it.unit_label || it.product.unit;
        return {
          ...it,
          product: {
            ...it.product,
            unit: mult === 1 ? it.product.unit : `${it.product.unit} · ${label}`,
            sell_price: unitPrice,
          },
          qty: calculateStockDeduction(it.qty, mult),
        };
      });

      const tx = await completeTransaction({
        items: preparedItems,
        discountType,
        discountValue,
        paymentMethod,
        amountPaid: paymentMethod === 'cash' ? cashPaid : grandTotal,
        customerName: paymentMethod === 'kasbon' ? customerName.trim() : '',
      });
      setLatestReceipt(tx);
      clearCart();
      setMobileDrawerOpen(false);
      setQrisModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      pushToast('Keranjang masih kosong!', 'warning');
      return;
    }
    if (paymentMethod === 'cash' && cashPaid < grandTotal) {
      pushToast('Uang bayar kurang dari total belanja!', 'error');
      return;
    }
    if (paymentMethod === 'kasbon' && !customerName.trim()) {
      pushToast('Nama pelanggan wajib diisi untuk Kasbon!', 'warning');
      return;
    }
    if (paymentMethod === 'qris') {
      setQrisPreview(getQrisImage());
      setQrisModalOpen(true);
      return;
    }
    await executeCheckout();
  };

  const cartPanelContent = (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-comic-yellow border-b-[3px] border-black">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 stroke-[2.5]" />
          <h2 className="font-display font-extrabold text-base uppercase">
            Keranjang ({cart.length})
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="comic-btn-sm bg-white px-2 py-1 text-xs hover:bg-comic-red hover:text-white"
              title="Kosongkan keranjang"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden comic-btn-sm bg-white p-1"
            aria-label="Tutup keranjang"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#FFFDF5]">
        {cart.length === 0 ? (
          <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-black/30 rounded-xl">
            <ShoppingCart className="w-10 h-10 text-black/30 mb-2 stroke-[2]" />
            <p className="font-display font-bold text-sm text-black/60">
              Belum ada barang di keranjang
            </p>
            <p className="text-xs text-black/50 mt-0.5">
              Klik produk di samping untuk mulai transaksi
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const mode = item.price_mode ?? 'eceran';
            const mult = item.unit_multiplier ?? 1;
            const unitPrice = getEffectiveUnitPrice(item);
            const presets = getQuickUnitPresets(
              item.product.unit,
              item.product.name,
              item.product.category,
              item.product.custom_unit_name,
              item.product.custom_unit_factor
            );
            const deductedStock = calculateStockDeduction(item.qty, mult);

            return (
              <div
                key={item.product.id}
                className="bg-white border-2 border-black rounded-xl shadow-[2px_2px_0px_#000] p-2.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm leading-tight truncate">
                      {item.product.name}
                    </p>
                    <p className="font-mono text-[11px] font-semibold text-neutral-600 mt-0.5">
                      {formatRupiah(unitPrice)} / {item.unit_label || item.product.unit} · Potong {deductedStock} {item.product.unit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateQty(item.product.id, 0)}
                    className="text-comic-red hover:bg-comic-red hover:text-white p-1 border border-transparent hover:border-black rounded-lg transition-all"
                    aria-label="Hapus item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Toggle Mode Eksklusif ECERAN vs GROSIR */}
                <div className="inline-flex border-2 border-black rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setCartPriceMode(item.product.id, 'eceran')}
                    className={`px-2 py-0.5 text-[10px] font-display font-extrabold uppercase ${
                      mode === 'eceran' ? 'bg-comic-yellow text-black' : 'bg-white text-neutral-600'
                    }`}
                  >
                    ECERAN
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartPriceMode(item.product.id, 'grosir')}
                    className={`px-2 py-0.5 text-[10px] font-display font-extrabold uppercase border-l-2 border-black ${
                      mode === 'grosir' ? 'bg-comic-blue text-black' : 'bg-white text-neutral-600'
                    }`}
                  >
                    GROSIR
                  </button>
                </div>

                {/* Preset Satuan */}
                <div className="flex flex-wrap gap-1">
                  {presets.map((preset) => {
                    const active = Math.abs(mult - preset.multiplier) < 0.0001;
                    return (
                      <button
                        key={preset.unit_name}
                        type="button"
                        onClick={() =>
                          setCartPresetUnit(item.product.id, preset.unit_name, preset.multiplier)
                        }
                        className={`px-2 py-0.5 text-[10px] font-extrabold border-2 border-black rounded-lg ${
                          active ? 'bg-comic-yellow' : 'bg-comic-bg hover:bg-white'
                        }`}
                      >
                        {preset.unit_name}
                      </button>
                    );
                  })}
                </div>

                {/* Harga Manual + Reset */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono font-bold text-neutral-600 shrink-0">
                    Harga Rp
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setCartManualPrice(item.product.id, Number(e.target.value))}
                    className="w-full h-7 px-2 font-mono font-bold text-xs border-2 border-black rounded-lg bg-[#FFFDF5]"
                  />
                  {item.manual_price_override && (
                    <button
                      type="button"
                      onClick={() => resetCartPrice(item.product.id)}
                      className="h-7 px-2 border-2 border-black rounded-lg bg-white hover:bg-comic-yellow text-[10px] font-bold flex items-center gap-1 shrink-0"
                      title="Reset ke harga mode/preset"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  )}
                </div>

                {/* Qty & Subtotal */}
                <div className="flex items-center justify-between pt-0.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, item.qty - 1)}
                      className="w-7 h-7 bg-comic-yellow border-2 border-black rounded-lg flex items-center justify-center font-bold active:translate-x-[1px] active:translate-y-[1px]"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="w-3.5 h-3.5 stroke-[3]" />
                    </button>
                    <input
                      type="number"
                      step="0.01"
                      min={0.01}
                      value={item.qty}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        updateQty(item.product.id, Number.isFinite(v) && v > 0 ? v : 0.01);
                      }}
                      className="w-14 h-7 text-center font-mono font-extrabold text-sm border-2 border-black rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateQty(item.product.id, item.qty + 1)}
                      className="w-7 h-7 bg-comic-green border-2 border-black rounded-lg flex items-center justify-center font-bold active:translate-x-[1px] active:translate-y-[1px]"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    </button>
                  </div>
                  <span className="font-mono font-extrabold text-sm">
                    {formatRupiah(unitPrice * item.qty)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Discount & Payment Section */}
      <div className="p-3 bg-white border-t-[3px] border-black space-y-3">
        {/* Diskon */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-display font-extrabold uppercase shrink-0">
            Diskon
          </span>
          <div className="flex border-2 border-black rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setDiscountType('nominal')}
              className={`px-2 py-1 text-xs font-display font-bold ${
                discountType === 'nominal'
                  ? 'bg-comic-yellow'
                  : 'bg-white text-neutral-600'
              }`}
            >
              Rp
            </button>
            <button
              type="button"
              onClick={() => setDiscountType('percent')}
              className={`px-2 py-1 text-xs font-display font-bold border-l-2 border-black ${
                discountType === 'percent'
                  ? 'bg-comic-yellow'
                  : 'bg-white text-neutral-600'
              }`}
            >
              %
            </button>
          </div>
          <input
            type="number"
            min={0}
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            placeholder={discountType === 'percent' ? '0%' : '0'}
            className="comic-input py-1 px-2 text-xs font-mono text-right"
          />
        </div>

        {/* Summary */}
        <div className="bg-comic-bg border-2 border-black rounded-xl p-2.5 space-y-1">
          <div className="flex justify-between text-xs font-semibold">
            <span>Subtotal</span>
            <span className="font-mono">{formatRupiah(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-xs font-bold text-comic-red">
              <span>Diskon</span>
              <span className="font-mono">-{formatRupiah(discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline border-t-2 border-black pt-1.5 mt-1">
            <span className="font-display font-extrabold text-sm uppercase">
              Total
            </span>
            <span className="font-mono font-extrabold text-xl">
              {formatRupiah(grandTotal)}
            </span>
          </div>
        </div>

        {/* Payment Method */}
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'cash', label: 'Tunai', icon: Banknote, active: 'bg-comic-green' },
            { id: 'qris', label: 'QRIS', icon: QrCode, active: 'bg-comic-blue' },
            {
              id: 'kasbon',
              label: 'Kasbon',
              icon: BookOpen,
              active: 'bg-comic-red text-white',
            },
          ].map((m) => {
            const Icon = m.icon;
            const selected = paymentMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id as PaymentMethod)}
                className={`py-2 px-1 border-2 border-black rounded-lg font-display font-extrabold text-xs flex flex-col items-center gap-0.5 transition-all ${
                  selected
                    ? `${m.active} shadow-[2px_2px_0px_#000] -translate-y-[0.5px]`
                    : 'bg-white hover:bg-neutral-100'
                }`}
              >
                <Icon className="w-4 h-4 stroke-[2.5]" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Conditional Payment Fields */}
        {paymentMethod === 'cash' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCashPaidInput(String(grandTotal))}
                className="comic-btn-sm bg-comic-yellow px-2 py-1 text-[11px]"
              >
                Uang Pas
              </button>
              {QUICK_CASH.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCashPaidInput(String(val))}
                  className="comic-btn-sm bg-white px-2 py-1 text-[11px] font-mono"
                >
                  {val / 1000}rb
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={cashPaidInput}
                onChange={(e) => setCashPaidInput(e.target.value)}
                placeholder="Nominal bayar..."
                className="comic-input py-1.5 text-sm font-mono font-bold"
              />
            </div>
            {cashPaid > 0 && (
              <div
                className={`flex justify-between text-xs font-extrabold px-2.5 py-1.5 border-2 border-black rounded-lg ${
                  cashPaid >= grandTotal
                    ? 'bg-comic-green/35 text-black'
                    : 'bg-comic-red/25 text-red-900'
                }`}
              >
                <span>
                  {cashPaid >= grandTotal ? 'Kembalian' : 'Kurang'}
                </span>
                <span className="font-mono">
                  {formatRupiah(
                    cashPaid >= grandTotal
                      ? changeAmount
                      : grandTotal - cashPaid
                  )}
                </span>
              </div>
            )}
          </div>
        )}

        {paymentMethod === 'kasbon' && (
          <div>
            <label className="block text-[11px] font-display font-bold uppercase mb-1">
              Nama Pelanggan (Wajib)
            </label>
            <input
              list="kasbon-customers"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Contoh: Bu Siti RT 02"
              className="comic-input py-1.5 text-sm"
            />
            <datalist id="kasbon-customers">
              {existingCustomers.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        )}

        <button
          type="button"
          onClick={handleCheckout}
          disabled={cart.length === 0 || submitting}
          className="comic-btn w-full bg-comic-green text-black py-3 text-base uppercase tracking-wide"
        >
          {submitting ? 'Memproses...' : `Bayar ${formatRupiah(grandTotal)}`}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full">
      {/* Left: Product Catalog */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {/* Search + Filter Bar */}
        <div className="comic-card p-3 space-y-3 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 stroke-[3] absolute left-3 top-1/2 -translate-y-1/2 text-black/60" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama produk, SKU, atau kategori..."
              className="comic-input pl-9 pr-8 py-2 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-black/60 hover:text-black"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['Semua', ...PRODUCT_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-2.5 py-1 text-xs font-display font-extrabold border-2 border-black rounded-lg transition-all ${
                  activeCategory === cat
                    ? 'bg-comic-blue shadow-[2px_2px_0px_#000] -translate-y-[0.5px]'
                    : 'bg-comic-bg hover:bg-comic-yellow'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="comic-card p-10 text-center bg-white">
            <p className="font-display font-extrabold text-lg">
              Produk tidak ditemukan
            </p>
            <p className="text-sm text-neutral-600 mt-1">
              Coba kata kunci lain atau tambah produk baru di menu Inventaris.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 pb-24 lg:pb-4">
            {filteredProducts.map((product) => {
              const inCart = cart.find((c) => c.product.id === product.id);
              const catColor =
                CATEGORY_COLORS[product.category] || 'bg-comic-yellow';
              const isOut = product.stock <= 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => addToCart(product.id)}
                  disabled={isOut}
                  className={`text-left comic-card p-3 flex flex-col justify-between gap-2 transition-all duration-75 relative ${
                    isOut
                      ? 'opacity-60 cursor-not-allowed bg-neutral-100'
                      : 'hover:-translate-x-[0.5px] hover:-translate-y-[0.5px] hover:shadow-[3px_3px_0px_#000] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none bg-white'
                  } ${inCart ? 'border-black bg-[#FFFBE6]' : ''}`}
                >
                  {inCart && (
                    <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 bg-comic-red text-white font-mono font-extrabold text-xs border-2 border-black rounded-lg shadow-[1px_1px_0px_#000] flex items-center justify-center">
                      {inCart.qty}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span
                        className={`text-[10px] font-display font-extrabold uppercase px-1.5 py-0.5 border-2 border-black rounded-md ${catColor}`}
                      >
                        {product.category.split('/')[0]}
                      </span>
                      <StockBadge
                        stock={product.stock}
                        minStock={product.min_stock}
                      />
                    </div>
                    <h3 className="font-display font-extrabold text-sm leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    {product.sku && (
                      <p className="font-mono text-[10px] text-neutral-500 mt-0.5">
                        {product.sku}
                      </p>
                    )}
                  </div>

                  <div className="flex items-end justify-between border-t-2 border-dashed border-black/25 pt-2">
                    <div>
                      <p className="font-mono font-extrabold text-base leading-none">
                        {formatRupiah(product.sell_price)}
                      </p>
                      <p className="text-[11px] font-semibold text-neutral-600 mt-0.5">
                        per {product.unit}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold bg-comic-bg border-2 border-black rounded-md px-1.5 py-0.5">
                      Stok {product.stock}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Desktop Cart Panel */}
      <aside className="hidden lg:flex w-[360px] xl:w-[390px] shrink-0 comic-card-lg flex-col overflow-hidden sticky top-4 max-h-[calc(100vh-120px)]">
        {cartPanelContent}
      </aside>

      {/* Mobile Floating Cart Button */}
      <div className="lg:hidden fixed bottom-[76px] left-3 right-3 z-30">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="comic-btn w-full bg-comic-yellow text-black py-3 px-4 justify-between"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 stroke-[2.5]" />
            <span>Keranjang ({cart.length} item)</span>
          </span>
          <span className="font-mono font-extrabold">
            {formatRupiah(grandTotal)}
          </span>
        </button>
      </div>

      {/* Mobile Cart Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 flex flex-col justify-end"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-full h-[88vh] bg-white border-t-[3px] border-black rounded-t-xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {cartPanelContent}
          </div>
        </div>
      )}

      {/* Digital Thermal Receipt Modal */}
      <ReceiptModal
        transaction={latestReceipt}
        onClose={() => setLatestReceipt(null)}
      />

      {qrisModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm bg-white border-[3px] border-black rounded-xl shadow-[4px_4px_0px_#000] p-4 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-black pb-2">
              <h3 className="font-display font-extrabold text-base uppercase">Konfirmasi QRIS</h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setQrisModalOpen(false)}
                className="px-2 py-0.5 border-2 border-black rounded-lg font-bold text-xs bg-gray-100"
              >
                Tutup
              </button>
            </div>

            <div className="text-center space-y-1">
              <p className="text-xs text-gray-600">Nominal harus dibayar</p>
              <p className="font-display font-extrabold text-2xl">{formatRupiah(grandTotal)}</p>
            </div>

            <div className="bg-white border-2 border-black rounded-lg p-2 flex items-center justify-center">
              <img
                src={qrisPreview}
                alt="QRIS Warung"
                className="max-h-64 w-auto object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>

            <p className="text-[11px] text-gray-600 text-center">
              Pastikan pembeli sudah scan &amp; mutasi/notif masuk sebelum konfirmasi.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setQrisModalOpen(false)}
                className="py-2.5 border-2 border-black rounded-lg font-bold text-xs uppercase bg-gray-100"
              >
                Batal / Ganti
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={executeCheckout}
                className="py-2.5 border-2 border-black rounded-lg font-extrabold text-xs uppercase bg-comic-blue text-black disabled:opacity-50"
              >
                {submitting ? 'Menyimpan...' : 'Sudah Dibayar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

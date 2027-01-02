import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Edit3,
  History,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type Product,
} from '../types';
import { formatDateTime, formatRupiah } from '../lib/format';
import { usePosStore } from '../store/usePosStore';
import { ComicModal, StockBadge } from '../components/comic/ComicUI';

type UnitOption = {
  unit_name: string;
  multiplier: number;
  sell_price?: number;
  is_base?: boolean;
};

function getQuickUnitPresets(baseUnit: string, productName = ''): UnitOption[] {
  const cleanBase = (baseUnit || 'pcs').trim();
  const lowerName = productName.toLowerCase();
  const lowerBase = cleanBase.toLowerCase();
  const baseOpt: UnitOption = { unit_name: cleanBase, multiplier: 1, sell_price: 0, is_base: true };

  if (lowerBase.includes('liter') || lowerBase === 'l' || lowerName.includes('minyak')) {
    return [
      baseOpt,
      { unit_name: '1/4 L', multiplier: 0.25, sell_price: 0 },
      { unit_name: '1/2 L', multiplier: 0.5, sell_price: 0 },
      { unit_name: 'Jerigen 5L', multiplier: 5, sell_price: 0 },
    ];
  }
  if (lowerName.includes('ale') || lowerName.includes('aqua') || lowerName.includes('mie') || lowerBase === 'pcs' || lowerBase === 'botol') {
    return [
      baseOpt,
      { unit_name: 'Renteng/Pak', multiplier: 10, sell_price: 0 },
      { unit_name: 'Dus (24)', multiplier: 24, sell_price: 0 },
      { unit_name: 'Dus (48)', multiplier: 48, sell_price: 0 },
    ];
  }
  return [baseOpt];
}

function calculateRestockAddition(qty: number, multiplier: number): number {
  return Number(qty || 0) * Math.max(0.0001, Number(multiplier || 1));
}

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Sembako',
  unit: 'pcs',
  cost_price: '',
  sell_price: '',
  stock: '',
  min_stock: '5',
};

export function InventoryPage() {
  const {
    products,
    restockLogs,
    addProduct,
    updateProduct,
    deleteProduct,
    restockProduct,
  } = usePosStore();

  const [subTab, setSubTab] = useState<'products' | 'logs'>('products');
  const [search, setSearch] = useState('');
  const [filterLowOnly, setFilterLowOnly] = useState(false);

  // Add/Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Restock Modal
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [restockQty, setRestockQty] = useState('');
  const [restockCost, setRestockCost] = useState('');
  const [restockNote, setRestockNote] = useState('');
  const [restockUnitLabel, setRestockUnitLabel] = useState('');
  const [restockMult, setRestockMult] = useState(1);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.min_stock).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const lowOk = !filterLowOnly || p.stock <= p.min_stock;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return lowOk && searchOk;
    });
  }, [products, search, filterLowOnly]);

  const openAddModal = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku || '',
      category: product.category,
      unit: product.unit,
      cost_price: String(product.cost_price),
      sell_price: String(product.sell_price),
      stock: String(product.stock),
      min_stock: String(product.min_stock),
    });
    setFormOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      unit: form.unit,
      cost_price: Math.max(0, Number(form.cost_price) || 0),
      sell_price: Math.max(0, Number(form.sell_price) || 0),
      stock: Math.max(0, parseInt(form.stock, 10) || 0),
      min_stock: Math.max(0, parseInt(form.min_stock, 10) || 0),
    };

    if (editing) {
      await updateProduct(editing.id, payload);
    } else {
      await addProduct(payload);
    }
    setFormOpen(false);
  };

  const openRestockModal = (product: Product) => {
    setRestockTarget(product);
    setRestockQty('');
    setRestockMult(1);
    setRestockUnitLabel('');
    setRestockCost(String(product.cost_price));
    setRestockNote('');
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = parseInt(restockQty, 10) || 0;
    const unitCost = Math.max(0, Number(restockCost) || 0);
    if (qty <= 0) return;

    await restockProduct({
      productId: restockTarget.id,
      qtyAdded: qty,
      unitCost,
      unitMultiplier: restockMult,
      unitLabel: restockUnitLabel || restockTarget.unit,
      note: restockNote.trim(),
    });
    setRestockTarget(null);
  };

  const handleDelete = async (product: Product) => {
    if (window.confirm(`Hapus produk "${product.name}"?`)) {
      await deleteProduct(product.id);
    }
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`comic-btn px-4 py-2 text-sm ${
              subTab === 'products' ? 'bg-comic-yellow' : 'bg-white'
            }`}
          >
            <Package className="w-4 h-4 stroke-[2.5]" />
            Daftar Produk ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`comic-btn px-4 py-2 text-sm ${
              subTab === 'logs' ? 'bg-comic-blue' : 'bg-white'
            }`}
          >
            <History className="w-4 h-4 stroke-[2.5]" />
            Riwayat Restock ({restockLogs.length})
          </button>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="comic-btn bg-comic-green text-black px-4 py-2 text-sm"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Tambah Produk
        </button>
      </div>

      {subTab === 'products' ? (
        <>
          {/* Filter bar */}
          <div className="comic-card p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center bg-white">
            <div className="relative flex-1">
              <Search className="w-4 h-4 stroke-[3] absolute left-3 top-1/2 -translate-y-1/2 text-black/60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari produk atau SKU..."
                className="comic-input pl-9 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterLowOnly((v) => !v)}
              className={`comic-btn-sm px-3 py-2 text-xs whitespace-nowrap ${
                filterLowOnly ? 'bg-comic-red text-white' : 'bg-comic-yellow'
              }`}
            >
              Stok Menipis / Habis ({lowStockCount})
            </button>
          </div>

          {/* Product Table */}
          <div className="comic-card overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-comic-yellow border-b-4 border-black text-xs font-display font-extrabold uppercase">
                    <th className="p-3">Produk</th>
                    <th className="p-3">Kategori</th>
                    <th className="p-3 text-right">Harga Modal</th>
                    <th className="p-3 text-right">Harga Jual</th>
                    <th className="p-3 text-right">Margin</th>
                    <th className="p-3 text-center">Stok</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y-2 divide-black/15 text-sm">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-neutral-500 font-semibold">
                        Tidak ada produk yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const margin = p.sell_price - p.cost_price;
                      return (
                        <tr key={p.id} className="hover:bg-[#FFFDF0]">
                          <td className="p-3">
                            <div className="font-display font-bold leading-snug">
                              {p.name}
                            </div>
                            <div className="font-mono text-[11px] text-neutral-500">
                              {p.sku || 'Tanpa SKU'} • Satuan: {p.unit}
                            </div>
                          </td>
                          <td className="p-3">
                            <span className="text-xs font-bold bg-comic-bg border-2 border-black px-2 py-0.5 whitespace-nowrap">
                              {p.category}
                            </span>
                          </td>
                          <td className="p-3 text-right font-mono font-semibold whitespace-nowrap">
                            {formatRupiah(p.cost_price)}
                          </td>
                          <td className="p-3 text-right font-mono font-extrabold whitespace-nowrap">
                            {formatRupiah(p.sell_price)}
                          </td>
                          <td className="p-3 text-right font-mono text-xs font-bold text-emerald-700 whitespace-nowrap">
                            +{formatRupiah(margin)}
                          </td>
                          <td className="p-3 text-center font-mono font-extrabold whitespace-nowrap">
                            {p.stock}{' '}
                            <span className="text-[11px] font-normal text-neutral-500">
                              (min {p.min_stock})
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <StockBadge stock={p.stock} minStock={p.min_stock} />
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openRestockModal(p)}
                                className="comic-btn-sm bg-comic-blue px-2.5 py-1 text-xs"
                                title="Barang Masuk / Restock"
                              >
                                <ArrowDownToLine className="w-3.5 h-3.5 stroke-[2.5]" />
                                <span className="hidden xl:inline">Restock</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="comic-btn-sm bg-comic-yellow p-1.5"
                                title="Edit Produk"
                              >
                                <Edit3 className="w-3.5 h-3.5 stroke-[2.5]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p)}
                                className="comic-btn-sm bg-comic-red text-white p-1.5"
                                title="Hapus Produk"
                              >
                                <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Restock Logs */
        <div className="comic-card overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-comic-blue border-b-4 border-black text-xs font-display font-extrabold uppercase">
                  <th className="p-3">Waktu</th>
                  <th className="p-3">Produk</th>
                  <th className="p-3 text-center">Jumlah Masuk</th>
                  <th className="p-3 text-right">Total Modal</th>
                  <th className="p-3 text-center">Sumber</th>
                  <th className="p-3">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-black/15 text-sm">
                {restockLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-neutral-500 font-semibold">
                      Belum ada riwayat barang masuk.
                    </td>
                  </tr>
                ) : (
                  restockLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FFFDF0]">
                      <td className="p-3 font-mono text-xs whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="p-3 font-display font-bold">{log.product_name}</td>
                      <td className="p-3 text-center font-mono font-extrabold text-emerald-700">
                        +{log.qty_added}
                      </td>
                      <td className="p-3 text-right font-mono font-bold whitespace-nowrap">
                        {formatRupiah(log.total_cost)}
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`comic-badge ${
                            log.source === 'telegram'
                              ? 'bg-comic-blue'
                              : 'bg-comic-yellow'
                          }`}
                        >
                          {log.source === 'telegram' ? 'Telegram' : 'Web POS'}
                        </span>
                      </td>
                      <td className="p-3 text-xs text-neutral-700">
                        {log.note || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Produk */}
      <ComicModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Produk' : 'Tambah Produk Baru'}
        accent={editing ? 'yellow' : 'green'}
      >
        <form onSubmit={handleSaveProduct} className="space-y-3">
          <div>
            <label className="block text-xs font-display font-extrabold uppercase mb-1">
              Nama Produk *
            </label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Contoh: Minyak Goreng Bimoli 2L"
              className="comic-input text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                SKU / Barcode (Opsional)
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="MYK-002"
                className="comic-input text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Satuan *
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="comic-input text-sm"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-display font-extrabold uppercase mb-1">
              Kategori *
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="comic-input text-sm"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Harga Modal (Rp) *
              </label>
              <input
                required
                type="number"
                min={0}
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                className="comic-input text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Harga Jual (Rp) *
              </label>
              <input
                required
                type="number"
                min={0}
                value={form.sell_price}
                onChange={(e) => setForm({ ...form, sell_price: e.target.value })}
                className="comic-input text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Stok Saat Ini *
              </label>
              <input
                required
                type="number"
                min={0}
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="comic-input text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Batas Stok Minimum *
              </label>
              <input
                required
                type="number"
                min={0}
                value={form.min_stock}
                onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                className="comic-input text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              className="comic-btn bg-comic-green px-5 py-2 text-sm"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </ComicModal>

      {/* Modal Barang Masuk (Restock) */}
      <ComicModal
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title="Barang Masuk (Restock)"
        accent="blue"
      >
        {restockTarget && (
          <form onSubmit={handleRestockSubmit} className="space-y-3">
            <div className="bg-white border-[3px] border-black p-3">
              <p className="font-display font-extrabold text-base">
                {restockTarget.name}
              </p>
              <p className="font-mono text-xs text-neutral-600 mt-0.5">
                Stok saat ini: <b>{restockTarget.stock} {restockTarget.unit}</b> • Modal lama: {formatRupiah(restockTarget.cost_price)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-display font-extrabold uppercase mb-1">
                  <div className="flex flex-wrap gap-1.5">
                {getQuickUnitPresets(restockTarget.unit, restockTarget.name).map((opt: UnitOption) => (
                  <button
                    key={`${opt.unit_name}-${opt.multiplier}`}
                    type="button"
                    onClick={() => {
                      setRestockUnitLabel(opt.unit_name);
                      setRestockMult(opt.multiplier);
                    }}
                    className={`px-2.5 py-1 rounded border-2 border-black text-xs font-bold ${
                      restockMult === opt.multiplier
                        ? 'bg-amber-300 text-black'
                        : 'bg-white text-neutral-700'
                    }`}
                  >
                    {opt.unit_name} (x{opt.multiplier})
                  </button>
                ))}
              </div>
              Jumlah Masuk ({restockTarget.unit}) *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  placeholder="Contoh: 20"
                  className="comic-input text-sm font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-display font-extrabold uppercase mb-1">
                  Harga Modal / {restockTarget.unit}
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  value={restockCost}
                  onChange={(e) => setRestockCost(e.target.value)}
                  className="comic-input text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Catatan / Supplier (Opsional)
              </label>
              <input
                type="text"
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                placeholder="Contoh: Belanja di Pasar Induk"
                className="comic-input text-sm"
              />
            </div>

            {Number(restockQty) > 0 && (
              <div className="bg-comic-green/35 border-[3px] border-black p-2.5 flex justify-between text-xs font-display font-extrabold">
                <span>Stok Baru: {restockTarget.stock + calculateRestockAddition(parseInt(restockQty, 10) || 0, restockMult)} {restockTarget.unit}</span>
                <span className="font-mono">
                  Total Modal: {formatRupiah((parseInt(restockQty, 10) || 0) * (Number(restockCost) || 0))}
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="comic-btn bg-white px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="comic-btn bg-comic-blue px-5 py-2 text-sm"
              >
                Simpan Restock
              </button>
            </div>
          </form>
        )}
      </ComicModal>
    </div>
  );
}

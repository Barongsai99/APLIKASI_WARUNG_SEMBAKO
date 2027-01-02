import React, { useMemo, useState } from 'react';
import { Banknote, BookOpen, CheckCircle2, Search, User } from 'lucide-react';
import type { DebtRecord } from '../types';
import { formatDateTime, formatRupiah } from '../lib/format';
import { usePosStore } from '../store/usePosStore';
import { ComicModal } from '../components/comic/ComicUI';

export function DebtsPage() {
  const { debts, payDebt } = usePosStore();
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'paid'>('active');
  const [payTarget, setPayTarget] = useState<DebtRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'qris'>('cash');
  const [payNote, setPayNote] = useState('');

  const summary = useMemo(() => {
    const unpaidTotal = debts.reduce((s, d) => s + d.remaining_amount, 0);
    const activeCount = debts.filter((d) => d.status !== 'paid').length;
    const paidCount = debts.filter((d) => d.status === 'paid').length;
    return { unpaidTotal, activeCount, paidCount };
  }, [debts]);

  const filteredDebts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debts.filter((d) => {
      const statusOk =
        filterStatus === 'all' ||
        (filterStatus === 'active' && d.status !== 'paid') ||
        (filterStatus === 'paid' && d.status === 'paid');
      const searchOk =
        !q ||
        d.customer_name.toLowerCase().includes(q) ||
        d.invoice_no.toLowerCase().includes(q) ||
        d.items_summary.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [debts, search, filterStatus]);

  const openPayModal = (debt: DebtRecord) => {
    setPayTarget(debt);
    setPayAmount(String(debt.remaining_amount));
    setPayMethod('cash');
    setPayNote('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amount = Number(payAmount) || 0;
    if (amount <= 0) return;

    await payDebt({
      debtId: payTarget.id,
      amount,
      method: payMethod,
      note: payNote.trim(),
    });
    setPayTarget(null);
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="comic-card p-4 bg-comic-red text-white">
          <p className="text-xs font-display font-extrabold uppercase opacity-90">
            Total Kasbon Belum Lunas
          </p>
          <p className="font-mono font-extrabold text-2xl mt-1">
            {formatRupiah(summary.unpaidTotal)}
          </p>
        </div>
        <div className="comic-card p-4 bg-comic-yellow">
          <p className="text-xs font-display font-extrabold uppercase">
            Tagihan Aktif
          </p>
          <p className="font-mono font-extrabold text-2xl mt-1">
            {summary.activeCount} catatan
          </p>
        </div>
        <div className="comic-card p-4 bg-comic-green">
          <p className="text-xs font-display font-extrabold uppercase">
            Sudah Lunas
          </p>
          <p className="font-mono font-extrabold text-2xl mt-1">
            {summary.paidCount} catatan
          </p>
        </div>
      </div>

      {/* Filter */}
      <div className="comic-card p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center bg-white">
        <div className="relative flex-1">
          <Search className="w-4 h-4 stroke-[3] absolute left-3 top-1/2 -translate-y-1/2 text-black/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelanggan, no. struk, atau barang..."
            className="comic-input pl-9 py-2 text-sm"
          />
        </div>
        <div className="flex gap-1.5">
          {[
            { id: 'active', label: 'Belum Lunas' },
            { id: 'paid', label: 'Lunas' },
            { id: 'all', label: 'Semua' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id as 'all' | 'active' | 'paid')}
              className={`comic-btn-sm px-3 py-1.5 text-xs ${
                filterStatus === tab.id ? 'bg-comic-blue' : 'bg-comic-bg'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Debt List */}
      {filteredDebts.length === 0 ? (
        <div className="comic-card p-10 text-center bg-white">
          <BookOpen className="w-10 h-10 mx-auto text-black/30 mb-2" />
          <p className="font-display font-extrabold text-lg">
            {filterStatus === 'active'
              ? 'Mantap! Tidak ada kasbon yang belum lunas.'
              : 'Belum ada data kasbon.'}
          </p>
          <p className="text-sm text-neutral-600 mt-1">
            Transaksi dengan metode pembayaran &quot;Kasbon&quot; di halaman Kasir akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredDebts.map((debt) => (
            <div key={debt.id} className="comic-card p-4 bg-white flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 bg-comic-yellow border-2 border-black rounded-xl shadow-[2px_2px_0px_#000] flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base leading-tight">
                      {debt.customer_name}
                    </h3>
                    <p className="font-mono text-[11px] text-neutral-500">
                      {debt.invoice_no} • {formatDateTime(debt.created_at)}
                    </p>
                  </div>
                </div>
                <span
                  className={`comic-badge ${
                    debt.status === 'paid'
                      ? 'bg-comic-green'
                      : debt.status === 'partial'
                      ? 'bg-comic-yellow'
                      : 'bg-comic-red text-white'
                  }`}
                >
                  {debt.status === 'paid'
                    ? 'LUNAS'
                    : debt.status === 'partial'
                    ? 'CICIL'
                    : 'BELUM BAYAR'}
                </span>
              </div>

              <div className="bg-comic-bg border-2 border-black rounded-xl p-2.5 text-xs">
                <p className="font-display font-bold uppercase text-[10px] text-neutral-500 mb-0.5">
                  Barang Diutang
                </p>
                <p className="font-semibold">{debt.items_summary}</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div className="border-2 border-black rounded-lg p-1.5 bg-white">
                  <p className="text-[10px] font-display uppercase text-neutral-500">Total</p>
                  <p className="font-extrabold">{formatRupiah(debt.original_amount)}</p>
                </div>
                <div className="border-2 border-black rounded-lg p-1.5 bg-comic-green/20">
                  <p className="text-[10px] font-display uppercase text-neutral-600">Dibayar</p>
                  <p className="font-extrabold">{formatRupiah(debt.paid_amount)}</p>
                </div>
                <div className="border-2 border-black rounded-lg p-1.5 bg-comic-red/15">
                  <p className="text-[10px] font-display uppercase text-neutral-600">Sisa</p>
                  <p className="font-extrabold text-comic-red">
                    {formatRupiah(debt.remaining_amount)}
                  </p>
                </div>
              </div>

              {debt.payments.length > 0 && (
                <div className="border-t-2 border-dashed border-black/20 pt-2 space-y-1">
                  <p className="text-[10px] font-display font-extrabold uppercase text-neutral-500">
                    Riwayat Cicilan
                  </p>
                  {debt.payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="flex justify-between text-[11px] font-mono"
                    >
                      <span>
                        {formatDateTime(pay.paid_at)} ({pay.method.toUpperCase()})
                      </span>
                      <span className="font-bold text-emerald-700">
                        +{formatRupiah(pay.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {debt.status !== 'paid' ? (
                <button
                  type="button"
                  onClick={() => openPayModal(debt)}
                  className="comic-btn bg-comic-green py-2 text-sm mt-auto"
                >
                  <Banknote className="w-4 h-4 stroke-[2.5]" />
                  Bayar / Cicil Hutang
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 text-xs font-display font-extrabold text-emerald-700 pt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Lunas Sepenuhnya
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pay Debt Modal */}
      <ComicModal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="Bayar / Cicil Kasbon"
        accent="green"
      >
        {payTarget && (
          <form onSubmit={handlePaySubmit} className="space-y-3">
            <div className="bg-white border-2 border-black rounded-xl p-3">
              <p className="font-display font-extrabold text-base">
                {payTarget.customer_name}
              </p>
              <p className="font-mono text-xs text-neutral-600 mt-0.5">
                Sisa tagihan:{' '}
                <b className="text-comic-red">
                  {formatRupiah(payTarget.remaining_amount)}
                </b>
              </p>
            </div>

            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Nominal Bayar (Rp) *
              </label>
              <input
                required
                type="number"
                min={1}
                max={payTarget.remaining_amount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="comic-input font-mono font-bold text-base"
              />
              <div className="flex gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => setPayAmount(String(payTarget.remaining_amount))}
                  className="comic-btn-sm bg-comic-yellow px-2.5 py-1 text-xs"
                >
                  Bayar Lunas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPayAmount(String(Math.ceil(payTarget.remaining_amount / 2)))
                  }
                  className="comic-btn-sm bg-white px-2.5 py-1 text-xs"
                >
                  50%
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Metode Pembayaran
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayMethod('cash')}
                  className={`py-2 border-2 border-black rounded-lg font-display font-extrabold text-xs ${
                    payMethod === 'cash' ? 'bg-comic-green shadow-brutal-sm' : 'bg-white'
                  }`}
                >
                  Tunai
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod('qris')}
                  className={`py-2 border-2 border-black rounded-lg font-display font-extrabold text-xs ${
                    payMethod === 'qris' ? 'bg-comic-blue shadow-brutal-sm' : 'bg-white'
                  }`}
                >
                  QRIS
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-display font-extrabold uppercase mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Contoh: Titip lewat anaknya"
                className="comic-input text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="comic-btn bg-white px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="comic-btn bg-comic-green px-5 py-2 text-sm"
              >
                Catat Pembayaran
              </button>
            </div>
          </form>
        )}
      </ComicModal>
    </div>
  );
}

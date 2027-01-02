import React, { useMemo, useState } from 'react';
import {
  Ban,
  BarChart3,
  BookOpen,
  Eye,
  Receipt,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { Transaction } from '../types';
import { formatDateTime, formatRupiah, formatRupiahShort } from '../lib/format';
import { usePosStore } from '../store/usePosStore';
import { PaymentBadge } from '../components/comic/ComicUI';
import { ReceiptModal } from '../components/pos/ReceiptModal';

type ReportPeriod = 'today' | 'month' | 'year';

export function ReportsPage() {
  const { transactions, debts, voidTransaction } = usePosStore();
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [viewingTx, setViewingTx] = useState<Transaction | null>(null);

  const periodStart = useMemo(() => {
    const now = new Date();
    if (period === 'today') {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    }
    if (period === 'month') {
      return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    }
    return new Date(now.getFullYear(), 0, 1).getTime();
  }, [period]);

  const periodTx = useMemo(() => {
    return transactions.filter(
      (t) => new Date(t.created_at).getTime() >= periodStart
    );
  }, [transactions, periodStart]);

  const completedPeriodTx = useMemo(
    () => periodTx.filter((t) => t.status === 'completed'),
    [periodTx]
  );

  const metrics = useMemo(() => {
    const omzet = completedPeriodTx.reduce((s, t) => s + t.total, 0);
    const profit = completedPeriodTx.reduce((s, t) => s + t.profit, 0);
    const count = completedPeriodTx.length;
    const unpaidKasbon = debts.reduce((s, d) => s + d.remaining_amount, 0);
    return { omzet, profit, count, unpaidKasbon };
  }, [completedPeriodTx, debts]);

  // 7-day sales chart data
  const chartDays = useMemo(() => {
    const days: Array<{ key: string; label: string; total: number }> = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = d.toLocaleDateString('id-ID', { weekday: 'short' });
      days.push({ key, label, total: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const tx of transactions) {
      if (tx.status !== 'completed') continue;
      const d = new Date(tx.created_at);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const entry = dayMap.get(key);
      if (entry) entry.total += tx.total;
    }
    return days;
  }, [transactions]);

  const maxDayTotal = Math.max(1, ...chartDays.map((d) => d.total));

  // Top 5 products
  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const tx of completedPeriodTx) {
      for (const item of tx.items) {
        const key = item.product_name;
        const curr = map.get(key) || { name: key, qty: 0, revenue: 0 };
        curr.qty += item.qty;
        curr.revenue += item.subtotal;
        map.set(key, curr);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [completedPeriodTx]);

  const handleVoid = async (tx: Transaction) => {
    if (
      window.confirm(
        `Batalkan transaksi ${tx.invoice_no}? Stok produk akan dikembalikan.`
      )
    ) {
      await voidTransaction(tx.id);
    }
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 stroke-[2.5]" />
          <h2 className="font-display font-extrabold text-lg uppercase">
            Laporan & Dashboard
          </h2>
        </div>
        <div className="flex gap-1.5">
          {[
            { id: 'today', label: 'Hari Ini' },
            { id: 'month', label: 'Bulan Ini' },
            { id: 'year', label: 'Tahun Ini' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id as ReportPeriod)}
              className={`comic-btn-sm px-3 py-1.5 text-xs ${
                period === p.id ? 'bg-comic-yellow' : 'bg-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="comic-card p-4 bg-comic-yellow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-extrabold uppercase">
              Omzet
            </span>
            <Wallet className="w-5 h-5 stroke-[2.5]" />
          </div>
          <p className="font-mono font-extrabold text-2xl mt-2">
            {formatRupiah(metrics.omzet)}
          </p>
        </div>

        <div className="comic-card p-4 bg-comic-green">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-extrabold uppercase">
              Est. Laba Bersih
            </span>
            <TrendingUp className="w-5 h-5 stroke-[2.5]" />
          </div>
          <p className="font-mono font-extrabold text-2xl mt-2">
            {formatRupiah(metrics.profit)}
          </p>
        </div>

        <div className="comic-card p-4 bg-comic-blue">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-extrabold uppercase">
              Jumlah Transaksi
            </span>
            <Receipt className="w-5 h-5 stroke-[2.5]" />
          </div>
          <p className="font-mono font-extrabold text-2xl mt-2">
            {metrics.count}
          </p>
        </div>

        <div className="comic-card p-4 bg-comic-red text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-extrabold uppercase">
              Kasbon Belum Lunas
            </span>
            <BookOpen className="w-5 h-5 stroke-[2.5]" />
          </div>
          <p className="font-mono font-extrabold text-2xl mt-2">
            {formatRupiah(metrics.unpaidKasbon)}
          </p>
        </div>
      </div>

      {/* Chart + Top 5 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 7-day bar chart (Neo-Brutalism) */}
        <div className="lg:col-span-2 comic-card p-4 bg-white">
          <h3 className="font-display font-extrabold text-sm uppercase mb-4">
            Penjualan 7 Hari Terakhir
          </h3>
          <div className="h-52 flex items-end gap-2 sm:gap-3 pt-6 pb-2 border-b-[3px] border-black">
            {chartDays.map((day, idx) => {
              const pct = day.total > 0 ? Math.max(8, Math.round((day.total / maxDayTotal) * 100)) : 3;
              const isToday = idx === chartDays.length - 1;
              return (
                <div
                  key={day.key}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                >
                  <span className="font-mono text-[10px] font-bold mb-1 whitespace-nowrap">
                    {day.total > 0 ? formatRupiahShort(day.total) : '0'}
                  </span>
                  <div
                    className={`w-full border-2 border-black rounded-t-lg transition-all ${
                      day.total > 0
                        ? isToday
                          ? 'bg-comic-green shadow-[2px_0px_0px_#000]'
                          : 'bg-comic-yellow shadow-[2px_0px_0px_#000]'
                        : 'bg-neutral-200 border-dashed'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${day.label}: ${formatRupiah(day.total)}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 sm:gap-3 mt-2">
            {chartDays.map((day, idx) => (
              <div
                key={day.key}
                className={`flex-1 text-center font-display text-xs ${
                  idx === chartDays.length - 1 ? 'font-extrabold' : 'font-semibold text-neutral-600'
                }`}
              >
                {day.label}
              </div>
            ))}
          </div>
        </div>

        {/* Top 5 Products */}
        <div className="comic-card p-4 bg-white">
          <div className="flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 stroke-[2.5] text-amber-600" />
            <h3 className="font-display font-extrabold text-sm uppercase">
              Top 5 Terlaris
            </h3>
          </div>
          {topProducts.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-center text-xs font-semibold text-neutral-500">
              Belum ada penjualan pada periode ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center gap-2.5 p-2 border-2 border-black rounded-lg bg-comic-bg"
                >
                  <span
                    className={`w-6 h-6 shrink-0 border-2 border-black font-mono font-extrabold text-xs flex items-center justify-center ${
                      idx === 0
                        ? 'bg-comic-yellow'
                        : idx === 1
                        ? 'bg-comic-blue'
                        : 'bg-white'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-xs truncate">
                      {item.name}
                    </p>
                    <p className="font-mono text-[10px] text-neutral-600">
                      {formatRupiah(item.revenue)}
                    </p>
                  </div>
                  <span className="font-mono font-extrabold text-xs bg-white border-2 border-black rounded-md px-1.5 py-0.5">
                    {item.qty}×
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transaction History */}
      <div className="comic-card overflow-hidden bg-white">
        <div className="px-4 py-3 bg-comic-blue border-b-[3px] border-black flex items-center justify-between">
          <h3 className="font-display font-extrabold text-sm uppercase">
            Riwayat Transaksi ({periodTx.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-comic-bg border-b-[3px] border-black text-xs font-display font-extrabold uppercase">
                <th className="p-3">No. Struk</th>
                <th className="p-3">Waktu</th>
                <th className="p-3">Metode</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right">Est. Laba</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-black/15 text-sm">
              {periodTx.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500 font-semibold">
                    Belum ada transaksi pada periode ini.
                  </td>
                </tr>
              ) : (
                periodTx.map((tx) => (
                  <tr
                    key={tx.id}
                    className={
                      tx.status === 'void'
                        ? 'bg-neutral-100 opacity-70'
                        : 'hover:bg-[#FFFDF0]'
                    }
                  >
                    <td className="p-3 font-mono font-bold text-xs whitespace-nowrap">
                      {tx.invoice_no}
                      {tx.customer_name && (
                        <div className="text-[10px] text-neutral-600 font-body">
                          {tx.customer_name}
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-mono text-xs whitespace-nowrap">
                      {formatDateTime(tx.created_at)}
                    </td>
                    <td className="p-3">
                      <PaymentBadge method={tx.payment_method} />
                    </td>
                    <td className="p-3 text-right font-mono font-extrabold whitespace-nowrap">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className="p-3 text-right font-mono text-xs font-bold text-emerald-700 whitespace-nowrap">
                      {formatRupiah(tx.profit)}
                    </td>
                    <td className="p-3 text-center">
                      {tx.status === 'completed' ? (
                        <span className="comic-badge bg-comic-green">SUKSES</span>
                      ) : (
                        <span className="comic-badge bg-comic-red text-white">
                          VOID
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingTx(tx)}
                          className="comic-btn-sm bg-comic-yellow p-1.5"
                          title="Lihat Struk"
                        >
                          <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                        {tx.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleVoid(tx)}
                            className="comic-btn-sm bg-comic-red text-white p-1.5"
                            title="Batalkan / Void Transaksi"
                          >
                            <Ban className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
      />
    </div>
  );
}

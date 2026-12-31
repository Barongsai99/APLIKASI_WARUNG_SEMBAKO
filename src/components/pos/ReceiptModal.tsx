import React, { useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import type { Transaction } from '../../types';
import { buildReceiptText, formatDateTime, formatRupiah } from '../../lib/format';
import { usePosStore } from '../../store/usePosStore';
import { ComicModal } from '../comic/ComicUI';

interface ReceiptModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const { settings, pushToast } = usePosStore();
  const [copied, setCopied] = useState(false);

  if (!transaction) return null;

  const handleCopy = async () => {
    const text = buildReceiptText(
      transaction,
      settings.store_name,
      settings.address,
      settings.phone,
      settings.receipt_footer
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      pushToast('Teks struk disalin! Siap kirim ke WhatsApp.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast('Gagal menyalin teks struk.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const methodLabel =
    transaction.payment_method === 'cash'
      ? 'TUNAI'
      : transaction.payment_method === 'qris'
      ? 'QRIS'
      : 'KASBON / NGUTANG';

  return (
    <ComicModal
      open={Boolean(transaction)}
      onClose={onClose}
      title="Struk Belanja Digital"
      accent="green"
      maxWidthClass="max-w-md"
    >
      {/* Thermal Comic Receipt */}
      <div
        id="thermal-receipt"
        className="bg-white border-[3px] border-black shadow-brutal p-4 font-mono text-xs text-black"
      >
        <div className="text-center border-b-2 border-dashed border-black pb-3 mb-3">
          <h4 className="font-display font-extrabold text-lg uppercase tracking-tight">
            {settings.store_name}
          </h4>
          <p className="text-[11px] mt-0.5 leading-snug">{settings.address}</p>
          {settings.phone && (
            <p className="text-[11px] font-bold mt-0.5">WA: {settings.phone}</p>
          )}
        </div>

        <div className="space-y-1 border-b-2 border-dashed border-black pb-3 mb-3 text-[11px]">
          <div className="flex justify-between">
            <span>No. Struk</span>
            <span className="font-bold">{transaction.invoice_no}</span>
          </div>
          <div className="flex justify-between">
            <span>Waktu</span>
            <span>{formatDateTime(transaction.created_at)}</span>
          </div>
          <div className="flex justify-between">
            <span>Metode</span>
            <span className="font-bold">{methodLabel}</span>
          </div>
          {transaction.customer_name && (
            <div className="flex justify-between">
              <span>Pelanggan</span>
              <span className="font-bold">{transaction.customer_name}</span>
            </div>
          )}
          {transaction.status === 'void' && (
            <div className="mt-2 bg-comic-red text-white text-center py-1 font-display font-extrabold border-2 border-black">
              DIBATALKAN / VOID
            </div>
          )}
        </div>

        {/* Items */}
        <div className="space-y-2 border-b-2 border-dashed border-black pb-3 mb-3">
          {transaction.items.map((item) => (
            <div key={item.id}>
              <div className="font-bold leading-snug">{item.product_name}</div>
              <div className="flex justify-between text-[11px] text-neutral-700">
                <span>
                  {item.qty} {item.unit} × {formatRupiah(item.sell_price)}
                </span>
                <span className="font-bold text-black">
                  {formatRupiah(item.subtotal)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatRupiah(transaction.subtotal)}</span>
          </div>
          {transaction.discount_amount > 0 && (
            <div className="flex justify-between text-comic-red font-bold">
              <span>
                Diskon{' '}
                {transaction.discount_type === 'percent'
                  ? `(${transaction.discount_value}%)`
                  : ''}
              </span>
              <span>-{formatRupiah(transaction.discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-extrabold border-t-2 border-black pt-1.5 mt-1.5">
            <span>TOTAL</span>
            <span>{formatRupiah(transaction.total)}</span>
          </div>

          {transaction.payment_method === 'cash' && (
            <>
              <div className="flex justify-between pt-1">
                <span>Bayar (Tunai)</span>
                <span>{formatRupiah(transaction.amount_paid)}</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700">
                <span>Kembalian</span>
                <span>{formatRupiah(transaction.change_amount)}</span>
              </div>
            </>
          )}
          {transaction.payment_method === 'kasbon' && (
            <div className="mt-2 p-1.5 bg-comic-yellow border-2 border-black text-center font-bold">
              Dicatat ke Buku Kasbon: {transaction.customer_name}
            </div>
          )}
        </div>

        <div className="text-center border-t-2 border-dashed border-black mt-4 pt-3 text-[10px] leading-snug">
          <p className="font-semibold">{settings.receipt_footer}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="no-print grid grid-cols-2 gap-3 mt-4">
        <button
          type="button"
          onClick={handlePrint}
          className="comic-btn bg-comic-yellow text-black py-2.5 px-3 text-sm"
        >
          <Printer className="w-4 h-4 stroke-[2.5]" />
          Cetak Struk
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="comic-btn bg-comic-blue text-black py-2.5 px-3 text-sm"
        >
          {copied ? (
            <Check className="w-4 h-4 stroke-[3]" />
          ) : (
            <Copy className="w-4 h-4 stroke-[2.5]" />
          )}
          {copied ? 'Tersalin!' : 'Salin WA'}
        </button>
      </div>
    </ComicModal>
  );
}

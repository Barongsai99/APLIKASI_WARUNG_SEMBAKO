import React from 'react';
import { X } from 'lucide-react';

interface ComicModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  accent?: 'yellow' | 'blue' | 'green' | 'red' | 'white';
  maxWidthClass?: string;
  children: React.ReactNode;
}

const ACCENT_BG = {
  yellow: 'bg-comic-yellow',
  blue: 'bg-comic-blue',
  green: 'bg-comic-green',
  red: 'bg-comic-red text-white',
  white: 'bg-white',
};

export function ComicModal({
  open,
  onClose,
  title,
  accent = 'yellow',
  maxWidthClass = 'max-w-lg',
  children,
}: ComicModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} bg-comic-bg border-4 border-black shadow-brutal-xl my-auto animate-[popIn_0.12s_ease-out]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between px-4 py-3 border-b-4 border-black ${ACCENT_BG[accent]}`}
        >
          <h3 className="font-display font-extrabold text-base sm:text-lg uppercase tracking-tight">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-white text-black border-[3px] border-black shadow-brutal-sm hover:bg-comic-red hover:text-white active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>
        <div className="p-4 sm:p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function StockBadge({
  stock,
  minStock,
}: {
  stock: number;
  minStock: number;
}) {
  if (stock <= 0) {
    return (
      <span className="comic-badge bg-comic-red text-white">HABIS</span>
    );
  }
  if (stock <= minStock) {
    return (
      <span className="comic-badge bg-comic-yellow text-black">MENIPIS</span>
    );
  }
  return <span className="comic-badge bg-comic-green text-black">AMAN</span>;
}

export function PaymentBadge({ method }: { method: 'cash' | 'qris' | 'kasbon' }) {
  if (method === 'cash') {
    return <span className="comic-badge bg-comic-green text-black">TUNAI</span>;
  }
  if (method === 'qris') {
    return <span className="comic-badge bg-comic-blue text-black">QRIS</span>;
  }
  return <span className="comic-badge bg-comic-red text-white">KASBON</span>;
}

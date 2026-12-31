import type { Transaction } from '../types';

export function formatRupiah(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  const abs = Math.abs(num).toLocaleString('id-ID');
  return num < 0 ? `-Rp ${abs}` : `Rp ${abs}`;
}

export function formatRupiahShort(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  }
  if (Math.abs(num) >= 1_000) {
    return `${Math.round(num / 1_000)}rb`;
  }
  return String(num);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateInvoiceNo(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `IV-${yy}${mm}${dd}-${rand}`;
}

export function buildReceiptText(
  tx: Transaction,
  storeName: string,
  address: string,
  phone: string,
  footer: string
): string {
  const methodLabel =
    tx.payment_method === 'cash'
      ? 'TUNAI'
      : tx.payment_method === 'qris'
      ? 'QRIS'
      : 'KASBON';

  const lines = [
    `*${storeName.toUpperCase()}*`,
    address,
    phone ? `WA: ${phone}` : '',
    '--------------------------------',
    `No.   : ${tx.invoice_no}`,
    `Tgl   : ${formatDateTime(tx.created_at)}`,
    tx.customer_name ? `Plg   : ${tx.customer_name}` : '',
    `Bayar : ${methodLabel}`,
    tx.status === 'void' ? 'STATUS: ** DIBATALKAN / VOID **' : '',
    '--------------------------------',
    ...tx.items.map(
      (it) =>
        `${it.product_name}\n  ${it.qty} ${it.unit} x ${formatRupiah(it.sell_price)} = ${formatRupiah(it.subtotal)}`
    ),
    '--------------------------------',
  ].filter(Boolean);

  if (tx.discount_amount > 0) {
    lines.push(`Subtotal : ${formatRupiah(tx.subtotal)}`);
    lines.push(`Diskon   : -${formatRupiah(tx.discount_amount)}`);
  }

  lines.push(`*TOTAL    : ${formatRupiah(tx.total)}*`);

  if (tx.payment_method === 'cash') {
    lines.push(`Dibayar  : ${formatRupiah(tx.amount_paid)}`);
    lines.push(`Kembali  : ${formatRupiah(tx.change_amount)}`);
  } else if (tx.payment_method === 'kasbon') {
    lines.push(`Masuk Buku Kasbon: ${tx.customer_name}`);
  }

  lines.push('--------------------------------');
  lines.push(footer || 'Terima kasih sudah berbelanja!');
  return lines.join('\n');
}

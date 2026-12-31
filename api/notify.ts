import type { VercelRequest, VercelResponse } from '@vercel/node';
import { escapeHtml, formatRupiah, sendTelegramMessage } from './_lib/supabaseAdmin';

type NotifyPayload =
  | {
      type: 'test';
      storeName?: string;
    }
  | {
      type: 'transaction';
      storeName?: string;
      invoiceNo: string;
      items: Array<{ name: string; qty: number; unit: string; subtotal: number }>;
      subtotal: number;
      discountAmount: number;
      total: number;
      paymentMethod: 'cash' | 'qris' | 'kasbon';
      amountPaid: number;
      changeAmount: number;
      customerName?: string;
      lowStockProducts?: Array<{ name: string; stock: number; minStock: number; unit: string }>;
    }
  | {
      type: 'restock';
      storeName?: string;
      productName: string;
      qtyAdded: number;
      unit: string;
      newStock: number;
      unitCost: number;
      totalCost: number;
      note?: string;
    }
  | {
      type: 'low_stock';
      storeName?: string;
      products: Array<{ name: string; stock: number; minStock: number; unit: string }>;
    };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Health / status check (aman, tidak pernah expose token)
  if (req.method === 'GET') {
    const configured = Boolean(
      process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
    );
    return res.status(200).json({ ok: true, configured });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    return res.status(200).json({
      ok: false,
      skipped: true,
      error: 'Telegram Bot belum dikonfigurasi di environment server.',
    });
  }

  const payload = req.body as NotifyPayload;
  if (!payload || !payload.type) {
    return res.status(400).json({ ok: false, error: 'Payload tidak valid' });
  }

  const store = escapeHtml(payload.storeName || 'ilyasviel_pos');
  let message = '';

  if (payload.type === 'test') {
    message = [
      `✅ <b>TES KONEKSI — ${store}</b>`,
      '',
      'Halo Bos! Bot Telegram sudah terhubung dengan aplikasi kasir.',
      'Notifikasi transaksi, restock, dan stok menipis siap dikirim otomatis.',
      '',
      'Ketik /help untuk melihat perintah kontrol jarak jauh.',
    ].join('\n');
  } else if (payload.type === 'transaction') {
    const methodLabel =
      payload.paymentMethod === 'cash'
        ? '💵 Tunai'
        : payload.paymentMethod === 'qris'
        ? '📱 QRIS'
        : '📝 Kasbon';

    const itemsText = payload.items
      .map(
        (item) =>
          `• ${escapeHtml(item.name)} (${item.qty} ${escapeHtml(item.unit)}) — ${formatRupiah(item.subtotal)}`
      )
      .join('\n');

    const lines = [
      `🧾 <b>TRANSAKSI BARU — ${store}</b>`,
      `No. Struk: <code>${escapeHtml(payload.invoiceNo)}</code>`,
      '━━━━━━━━━━━━━━━━━━',
      itemsText,
      '━━━━━━━━━━━━━━━━━━',
    ];

    if (payload.discountAmount > 0) {
      lines.push(`Subtotal: ${formatRupiah(payload.subtotal)}`);
      lines.push(`Diskon: -${formatRupiah(payload.discountAmount)}`);
    }

    lines.push(`<b>TOTAL: ${formatRupiah(payload.total)}</b>`);
    lines.push(`Metode: ${methodLabel}`);

    if (payload.paymentMethod === 'cash') {
      lines.push(`Bayar: ${formatRupiah(payload.amountPaid)}`);
      lines.push(`Kembalian: ${formatRupiah(payload.changeAmount)}`);
    } else if (payload.paymentMethod === 'kasbon') {
      lines.push(`Pelanggan: <b>${escapeHtml(payload.customerName || 'Pelanggan')}</b>`);
      lines.push('Status: <b>Masuk Buku Kasbon</b>');
    }

    if (payload.lowStockProducts && payload.lowStockProducts.length > 0) {
      lines.push('');
      lines.push('⚠️ <b>PERINGATAN STOK MENIPIS:</b>');
      for (const p of payload.lowStockProducts) {
        const icon = p.stock <= 0 ? '🔴' : '🟡';
        lines.push(
          `${icon} ${escapeHtml(p.name)}: sisa <b>${p.stock} ${escapeHtml(p.unit)}</b> (min ${p.minStock})`
        );
      }
    }

    message = lines.join('\n');
  } else if (payload.type === 'restock') {
    const lines = [
      `📦 <b>BARANG MASUK (RESTOCK) — ${store}</b>`,
      `Produk: <b>${escapeHtml(payload.productName)}</b>`,
      `Jumlah Masuk: <b>+${payload.qtyAdded} ${escapeHtml(payload.unit)}</b>`,
      `Stok Sekarang: <b>${payload.newStock} ${escapeHtml(payload.unit)}</b>`,
      `Harga Modal: ${formatRupiah(payload.unitCost)} / ${escapeHtml(payload.unit)}`,
      `Total Belanja: <b>${formatRupiah(payload.totalCost)}</b>`,
    ];
    if (payload.note) {
      lines.push(`Catatan: ${escapeHtml(payload.note)}`);
    }
    message = lines.join('\n');
  } else if (payload.type === 'low_stock') {
    const list = payload.products
      .map((p) => {
        const icon = p.stock <= 0 ? '🔴 HABIS' : '🟡 MENIPIS';
        return `${icon} — ${escapeHtml(p.name)} (sisa ${p.stock} ${escapeHtml(p.unit)}, min ${p.minStock})`;
      })
      .join('\n');
    message = [`⚠️ <b>ALERT STOK — ${store}</b>`, '', list].join('\n');
  } else {
    return res.status(400).json({ ok: false, error: 'Tipe notifikasi tidak dikenal' });
  }

  const result = await sendTelegramMessage(message);
  return res.status(result.ok ? 200 : 500).json(result);
}

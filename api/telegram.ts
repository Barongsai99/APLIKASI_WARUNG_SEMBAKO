import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  escapeHtml,
  formatRupiah,
  getSupabaseAdmin,
  sendTelegramMessage,
} from './_lib/supabaseAdmin.js';


interface TelegramUpdate {
  message?: {
    message_id: number;
    text?: string;
    chat: {
      id: number;
      first_name?: string;
    };
  };
}

/**
 * Hitung awal & akhir periode dalam zona waktu WIB (UTC+7).
 */
function getWibPeriodRange(period: 'hari' | 'bulan' | 'tahun') {
  const now = new Date();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibNow = new Date(now.getTime() + wibOffsetMs);

  const year = wibNow.getUTCFullYear();
  const month = wibNow.getUTCMonth();
  const day = wibNow.getUTCDate();

  let startWibMs: number;
  let label: string;

  if (period === 'hari') {
    startWibMs = Date.UTC(year, month, day, 0, 0, 0, 0);
    label = `HARI INI (${day}/${month + 1}/${year})`;
  } else if (period === 'bulan') {
    startWibMs = Date.UTC(year, month, 1, 0, 0, 0, 0);
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    label = `BULAN ${monthNames[month].toUpperCase()} ${year}`;
  } else {
    startWibMs = Date.UTC(year, 0, 1, 0, 0, 0, 0);
    label = `TAHUN ${year}`;
  }

  return {
    startIso: new Date(startWibMs - wibOffsetMs).toISOString(),
    label,
  };
}

const HELP_TEXT = [
  '🤖 <b>PERINTAH BOT — ilyasviel_pos</b>',
  '━━━━━━━━━━━━━━━━━━',
  '/hari — Laporan penjualan hari ini',
  '/bulan — Rekap penjualan bulan ini',
  '/tahun — Rekap penjualan tahun ini',
  '/stok — Cek produk stok menipis / habis',
  '/tambah &lt;nama_produk&gt; &lt;jumlah&gt;',
  '  Contoh: <code>/tambah indomie goreng 20</code>',
  '/help — Tampilkan bantuan ini',
].join('\n');

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      service: 'ilyasviel_pos telegram webhook',
      configured: Boolean(
        process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
      ),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const ownerChatId = process.env.TELEGRAM_CHAT_ID;
  if (!process.env.TELEGRAM_BOT_TOKEN || !ownerChatId) {
    return res.status(200).json({ ok: false, error: 'Bot env belum dikonfigurasi' });
  }

  const update = req.body as TelegramUpdate;
  const message = update?.message;
  if (!message || !message.text) {
    return res.status(200).json({ ok: true, ignored: true });
  }

  const chatId = message.chat.id;

  // Keamanan: hanya pemilik dengan TELEGRAM_CHAT_ID yang diizinkan
  if (String(chatId) !== String(ownerChatId).trim()) {
    await sendTelegramMessage(
      '⛔ <b>Akses ditolak.</b> Bot ini khusus untuk pemilik warung ilyasviel_pos.',
      chatId
    );
    return res.status(200).json({ ok: false, unauthorized: true });
  }

  const rawText = message.text.trim();
  const [rawCommand, ...args] = rawText.split(/\s+/);
  const command = rawCommand.split('@')[0].toLowerCase();

  if (command === '/start' || command === '/help') {
    await sendTelegramMessage(HELP_TEXT, chatId);
    return res.status(200).json({ ok: true });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    await sendTelegramMessage(
      '⚠️ Database Supabase belum terhubung di environment Vercel. Cek <code>SUPABASE_URL</code> dan <code>SUPABASE_SERVICE_ROLE_KEY</code>.',
      chatId
    );
    return res.status(200).json({ ok: false, error: 'Supabase not configured' });
  }

  // Laporan: /hari, /bulan, /tahun
  if (command === '/hari' || command === '/bulan' || command === '/tahun') {
    const period = command.slice(1) as 'hari' | 'bulan' | 'tahun';
    const { startIso, label } = getWibPeriodRange(period);

    const { data: txList, error } = await supabase
      .from('transactions')
      .select('total, profit, payment_method, status')
      .eq('status', 'completed')
      .gte('created_at', startIso);

    if (error) {
      await sendTelegramMessage(`❌ Gagal mengambil laporan: ${escapeHtml(error.message)}`, chatId);
      return res.status(200).json({ ok: false });
    }

    const rows = txList || [];
    const omzet = rows.reduce((sum, r) => sum + Number(r.total || 0), 0);
    const laba = rows.reduce((sum, r) => sum + Number(r.profit || 0), 0);
    const txCount = rows.length;
    const kasbonBaru = rows
      .filter((r) => r.payment_method === 'kasbon')
      .reduce((sum, r) => sum + Number(r.total || 0), 0);
    const tunaiTotal = rows
      .filter((r) => r.payment_method === 'cash')
      .reduce((sum, r) => sum + Number(r.total || 0), 0);
    const qrisTotal = rows
      .filter((r) => r.payment_method === 'qris')
      .reduce((sum, r) => sum + Number(r.total || 0), 0);

    const { data: debtRows, error: debtErr } = await supabase
      .from('debts')
      .select('remaining_amount, status')
      .in('status', ['unpaid', 'partial']);

    if (debtErr) {
      await sendTelegramMessage(`❌ Gagal mengambil data kasbon: ${escapeHtml(debtErr.message)}`, chatId);
      return res.status(200).json({ ok: false });
    }

    const sisaKasbonAktif = (debtRows || []).reduce(
      (sum, d) => sum + Math.max(0, Number(d.remaining_amount || 0)),
      0
    );

    const reply = [
      `📊 <b>LAPORAN ${label}</b>`,
      '━━━━━━━━━━━━━━━━━━',
      `💰 Omzet: <b>${formatRupiah(omzet)}</b>`,
      `📈 Est. Laba Bersih: <b>${formatRupiah(laba)}</b>`,
      `🧾 Jumlah Transaksi: <b>${txCount}</b>`,
      '━━━━━━━━━━━━━━━━━━',
      `💵 Tunai: ${formatRupiah(tunaiTotal)}`,
      `📱 QRIS: ${formatRupiah(qrisTotal)}`,
      `📝 Kasbon Baru: ${formatRupiah(kasbonBaru)}`,
      `📌 Sisa Kasbon Aktif: <b>${formatRupiah(sisaKasbonAktif)}</b>`,
    ].join('\n');

    await sendTelegramMessage(reply, chatId);
    return res.status(200).json({ ok: true });
  }

  // Cek stok menipis: /stok
  if (command === '/stok') {
    const { data: products, error } = await supabase
      .from('products')
      .select('name, stock, min_stock, unit')
      .order('stock', { ascending: true });

    if (error) {
      await sendTelegramMessage(`❌ Gagal mengambil stok: ${escapeHtml(error.message)}`, chatId);
      return res.status(200).json({ ok: false });
    }

    const list = products || [];
    if (list.length === 0) {
      await sendTelegramMessage('📦 Belum ada produk terdaftar di database.', chatId);
      return res.status(200).json({ ok: true });
    }

    let habis = 0;
    let menipis = 0;
    let aman = 0;

    const lines = list.map((item) => {
      const stock = Number(item.stock ?? 0);
      const minStock = Number(item.min_stock ?? 0);
      const unit = item.unit ? ` ${escapeHtml(item.unit)}` : '';

      let badge = '🟢';
      if (stock <= 0) {
        badge = '🔴 HABIS';
        habis += 1;
      } else if (stock <= minStock) {
        badge = '🟡 MENIPIS';
        menipis += 1;
      } else {
        badge = '🟢 AMAN';
        aman += 1;
      }

      return `${badge} <b>${escapeHtml(item.name)}</b>: ${stock}${unit} (min: ${minStock})`;
    });

    const reply = [
      `📦 <b>LAPORAN STOK (${list.length} PRODUK)</b>`,
      `🔴 Habis: <b>${habis}</b> | 🟡 Menipis: <b>${menipis}</b> | 🟢 Aman: <b>${aman}</b>`,
      '━━━━━━━━━━━━━━━━━━',
      ...lines,
    ].join('
');

    await sendTelegramMessage(reply, chatId);
    return res.status(200).json({ ok: true });
  }

    const listText = lowItems
      .map((p) => {
        const badge = Number(p.stock) <= 0 ? '🔴 HABIS' : '🟡 MENIPIS';
        return `${badge} — <b>${escapeHtml(p.name)}</b>: ${p.stock} ${escapeHtml(p.unit)} (min ${p.min_stock})`;
      })
      .join('\n');

    await sendTelegramMessage(
      [`⚠️ <b>DAFTAR STOK MENIPIS / HABIS (${lowItems.length})</b>`, '', listText].join('\n'),
      chatId
    );
    return res.status(200).json({ ok: true });
  }

  // Tambah stok: /tambah <nama_produk> <jumlah>
  if (command === '/tambah') {
    if (args.length < 2) {
      await sendTelegramMessage(
        'Format kurang tepat.\nGunakan: <code>/tambah &lt;nama_produk&gt; &lt;jumlah&gt;</code>\nContoh: <code>/tambah indomie goreng 20</code>',
        chatId
      );
      return res.status(200).json({ ok: true });
    }

    const qtyRaw = args[args.length - 1];
    const qty = parseInt(qtyRaw, 10);
    const searchName = args.slice(0, -1).join(' ').trim();

    if (!searchName || Number.isNaN(qty) || qty <= 0) {
      await sendTelegramMessage(
        'Jumlah harus berupa angka bulat positif.\nContoh: <code>/tambah beras ramos 10</code>',
        chatId
      );
      return res.status(200).json({ ok: true });
    }

    const { data: matches, error: searchErr } = await supabase
      .from('products')
      .select('id, name, stock, unit, cost_price')
      .ilike('name', `%${searchName}%`)
      .limit(5);

    if (searchErr) {
      await sendTelegramMessage(`❌ Gagal mencari produk: ${escapeHtml(searchErr.message)}`, chatId);
      return res.status(200).json({ ok: false });
    }

    if (!matches || matches.length === 0) {
      await sendTelegramMessage(
        `🔎 Produk "<b>${escapeHtml(searchName)}</b>" tidak ditemukan.`,
        chatId
      );
      return res.status(200).json({ ok: true });
    }

    if (matches.length > 1) {
      const exact = matches.find(
        (m) => m.name.toLowerCase() === searchName.toLowerCase()
      );
      if (!exact) {
        const list = matches.map((m) => `• ${escapeHtml(m.name)} (stok: ${m.stock})`).join('\n');
        await sendTelegramMessage(
          `Ditemukan beberapa produk yang mirip. Mohon tulis lebih spesifik:\n${list}`,
          chatId
        );
        return res.status(200).json({ ok: true });
      }
    }

    const target =
      matches.find((m) => m.name.toLowerCase() === searchName.toLowerCase()) ||
      matches[0];
    const newStock = Number(target.stock) + qty;
    const unitCost = Number(target.cost_price || 0);
    const totalCost = unitCost * qty;

    const { error: updateErr } = await supabase
      .from('products')
      .update({ stock: newStock })
      .eq('id', target.id);

    if (updateErr) {
      await sendTelegramMessage(`❌ Gagal update stok: ${escapeHtml(updateErr.message)}`, chatId);
      return res.status(200).json({ ok: false });
    }

    await supabase.from('restock_logs').insert({
      product_id: target.id,
      product_name: target.name,
      qty_added: qty,
      unit_cost: unitCost,
      total_cost: totalCost,
      source: 'telegram',
      note: 'Ditambahkan via perintah /tambah Telegram',
    });

    await sendTelegramMessage(
      [
        '✅ <b>RESTOCK VIA TELEGRAM BERHASIL!</b>',
        `Produk: <b>${escapeHtml(target.name)}</b>`,
        `Ditambah: <b>+${qty} ${escapeHtml(target.unit)}</b>`,
        `Stok Baru: <b>${newStock} ${escapeHtml(target.unit)}</b>`,
        `Est. Modal: ${formatRupiah(totalCost)}`,
      ].join('\n'),
      chatId
    );
    return res.status(200).json({ ok: true });
  }

  await sendTelegramMessage(
    `Perintah <code>${escapeHtml(command)}</code> tidak dikenal.\nKetik /help untuk melihat daftar perintah.`,
    chatId
  );
  return res.status(200).json({ ok: true });
}

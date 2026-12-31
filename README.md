# ilyasviel_pos — POS & Inventaris Warung Sembako

Aplikasi web **Point of Sale (POS)** dan **Manajemen Inventaris** untuk Warung Sembako dengan gaya visual **Neo-Brutalism Comic**, maskot interaktif **Si Ilyas** (SVG inline), sinkronisasi cloud **Supabase (PostgreSQL)**, ketahanan offline (`localStorage` + Backup JSON), serta integrasi **Bot Telegram** via Vercel Serverless Functions.

---

## Fitur Utama

- **Kasir (POS):** Grid produk besar, filter kategori (`Sembako`, `Minuman`, `Mie & Instan`, `Gas & Galon`, `Sabun/Kebersihan`, `Lainnya`), pencarian cepat, keranjang responsif (panel kanan desktop / drawer mobile), diskon `Rp` atau `%`, tombol uang cepat (`Uang Pas`, `10rb`, `20rb`, `50rb`, `100rb`), metode bayar **Tunai / QRIS / Kasbon**, dan **Struk Digital Thermal** (cetak & salin teks WhatsApp).
- **Manajemen Produk & Inventaris:** CRUD produk lengkap dengan SKU, satuan (`pcs`, `kg`, `liter`, `renteng`, `dus`, `tabung`), harga modal, harga jual, stok, batas minimum, badge status (`AMAN`, `MENIPIS`, `HABIS`), form **Barang Masuk (Restock)**, dan riwayat restock.
- **Buku Kasbon (Hutang Pelanggan):** Catatan piutang otomatis dari transaksi Kasbon, riwayat barang diutang, tombol **Bayar / Cicil Hutang**, dan riwayat cicilan.
- **Laporan & Dashboard:** Omzet, estimasi laba bersih, jumlah transaksi, total kasbon belum lunas (filter **Hari Ini / Bulan Ini / Tahun Ini**), grafik batang 7 hari terakhir, **Top 5 Produk Terlaris**, serta riwayat transaksi dengan fitur lihat ulang struk & **Void Transaksi** (mengembalikan stok).
- **Pengaturan & Backup Ganda:** Edit profil warung & pesan kaki struk, status koneksi Supabase & Telegram Bot, tombol **Isi Data Demo (15 Produk)**, dan **Export / Import JSON**.
- **Bot Telegram (Notifikasi + Kontrol Jarak Jauh):**
  - Notifikasi otomatis setiap ada transaksi baru, restock, dan stok menipis.
  - Perintah bot: `/hari`, `/bulan`, `/tahun`, `/stok`, `/tambah <nama_produk> <jumlah>`, `/help`.
  - Diamankan khusus untuk `TELEGRAM_CHAT_ID` milik pemilik warung.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, `lucide-react`
- **Cloud Database:** Supabase (PostgreSQL) + `localStorage` offline cache
- **Serverless Backend:** Vercel Functions (`/api/telegram.ts` & `/api/notify.ts`)

---

## 1. Menjalankan Secara Lokal

```bash
npm install
cp .env.example .env
# Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY (opsional untuk mode lokal)
npm run dev
```

> **Tips:** Jika `.env` belum diisi, aplikasi otomatis berjalan dalam **Mode Lokal** menggunakan `localStorage` dan 15 produk demo warung sembako.

---

## 2. Setup Database Supabase (Cloud Sync)

1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor** → **New query**.
3. Copy-paste seluruh isi file [`supabase/schema.sql`](supabase/schema.sql) lalu klik **Run**.
4. *(Opsional tapi disarankan)* Copy-paste seluruh isi file [`supabase/seed.sql`](supabase/seed.sql) lalu klik **Run** untuk mengisi 15 contoh produk warung sembako Indonesia.
5. Buka **Project Settings → API** dan catat nilai:
   - `Project URL` → untuk `VITE_SUPABASE_URL` & `SUPABASE_URL`
   - `anon public key` → untuk `VITE_SUPABASE_ANON_KEY`
   - `service_role secret key` → untuk `SUPABASE_SERVICE_ROLE_KEY` (hanya dipakai di server Vercel `/api/*`)

---

## 3. Setup Bot Telegram (`@BotFather`)

1. Buka Telegram, cari **`@BotFather`**, lalu kirim `/newbot`.
2. Ikuti instruksi untuk memberi nama dan username bot.
3. Simpan **HTTP API Token** → ini adalah `TELEGRAM_BOT_TOKEN`.
4. Cari **`@userinfobot`** di Telegram (atau kirim pesan ke bot Anda lalu cek `getUpdates`) untuk mendapatkan angka **Chat ID** Anda → ini adalah `TELEGRAM_CHAT_ID`.

---

## 4. Deploy ke Vercel

1. Push repositori ini ke GitHub (`Barongsai99/APLIKASI_WARUNG_SEMBAKO`).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repo `APLIKASI_WARUNG_SEMBAKO`.
3. Di bagian **Environment Variables**, tambahkan:

| Variable | Nilai | Keterangan |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | `https://xxx.supabase.co` | URL project Supabase (frontend) |
| `VITE_SUPABASE_ANON_KEY` | `eyJ...` | Anon key Supabase (frontend) |
| `SUPABASE_URL` | `https://xxx.supabase.co` | URL project Supabase (API serverless) |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` | Service role key (API serverless) |
| `TELEGRAM_BOT_TOKEN` | `123456:ABC...` | Token dari `@BotFather` (rahasia server) |
| `TELEGRAM_CHAT_ID` | `123456789` | Chat ID pemilik (whitelist bot) |

4. Klik **Deploy** dan catat domain hasil deploy, misalnya `https://ilyasviel-pos.vercel.app`.

---

## 5. Aktifkan Webhook Telegram (`setWebhook`)

Setelah deploy ke Vercel selesai, jalankan perintah `curl` berikut (ganti token dan domain Vercel Anda):

```bash
curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
  -d "url=https://<DOMAIN_VERCEL_ANDA>/api/telegram"
```

Cek status webhook dengan:

```bash
curl "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getWebhookInfo"
```

Jika sukses (`"ok": true`), buka bot Telegram Anda dan kirim `/help` untuk mulai mengontrol warung dari chat!

### Daftar Perintah Bot Telegram
- `/hari` — Laporan penjualan hari ini (omzet, estimasi laba bersih, jumlah transaksi, kasbon baru).
- `/bulan` — Rekap penjualan bulan ini.
- `/tahun` — Rekap penjualan tahun ini.
- `/stok` — Cek daftar produk yang stoknya menipis atau habis.
- `/tambah <nama_produk> <jumlah>` — Tambah stok produk langsung dari chat (contoh: `/tambah indomie goreng 20`).
- `/help` — Tampilkan daftar perintah.

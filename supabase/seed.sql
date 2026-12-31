-- =====================================================================
-- ilyasviel_pos — Seed Data (15 Produk Warung Sembako Populer Indonesia)
-- Jalankan setelah supabase/schema.sql
-- =====================================================================

insert into public.settings (id, store_name, address, phone, receipt_footer, telegram_enabled)
values (
  'default',
  'ilyasviel_pos',
  'Jl. Melati No. 88, RT 02/RW 05, Indonesia',
  '0812-3456-7890',
  'Terima kasih sudah belanja di ilyasviel_pos! Barang yang sudah dibeli tidak dapat dikembalikan.',
  true
)
on conflict (id) do nothing;

insert into public.products (name, sku, category, unit, cost_price, sell_price, stock, min_stock)
values
  ('Beras Ramos 5kg', 'BRS-001', 'Sembako', 'pcs', 68000, 75000, 12, 4),
  ('Minyak Goreng Bimoli 1L', 'MYK-001', 'Sembako', 'liter', 17500, 20000, 20, 6),
  ('Gula Pasir Gulaku 1kg', 'GLA-001', 'Sembako', 'kg', 16000, 18500, 15, 5),
  ('Telur Ayam Negeri 1kg', 'TLR-001', 'Sembako', 'kg', 25500, 29000, 4, 5),
  ('Tepung Terigu Segitiga Biru 1kg', 'TPG-001', 'Sembako', 'kg', 11000, 13000, 10, 4),
  ('Indomie Goreng Original', 'MIE-001', 'Mie & Instan', 'pcs', 2800, 3500, 40, 12),
  ('Indomie Ayam Bawang', 'MIE-002', 'Mie & Instan', 'pcs', 2700, 3500, 32, 10),
  ('Kopi Kapal Api Mix', 'MNM-001', 'Minuman', 'renteng', 12000, 15000, 8, 3),
  ('Teh Celup SariWangi', 'MNM-002', 'Minuman', 'pcs', 6500, 8500, 14, 4),
  ('Susu Kental Manis Frisian Flag', 'MNM-003', 'Minuman', 'pcs', 11500, 14000, 10, 3),
  ('Air Galon Aqua 19L', 'GLN-001', 'Gas & Galon', 'pcs', 17000, 22000, 6, 3),
  ('Gas LPG 3kg (Isi Ulang)', 'GAS-001', 'Gas & Galon', 'tabung', 18000, 22000, 3, 4),
  ('Sabun Mandi Lifebuoy', 'SBN-001', 'Sabun/Kebersihan', 'pcs', 3500, 5000, 18, 5),
  ('Deterjen Rinso Cair', 'SBN-002', 'Sabun/Kebersihan', 'renteng', 10000, 12500, 9, 3),
  ('Pasta Gigi Pepsodent 75g', 'SBN-003', 'Sabun/Kebersihan', 'pcs', 6000, 8000, 11, 3);

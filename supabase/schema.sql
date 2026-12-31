-- =====================================================================
-- ilyasviel_pos — Supabase PostgreSQL Schema
-- Copy & paste seluruh isi file ini ke Supabase Dashboard -> SQL Editor
-- =====================================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists "pgcrypto";

-- Helper trigger untuk updated_at otomatis
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. TABEL PRODUCTS (Master Barang & Stok)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text default '',
  category text not null default 'Sembako',
  unit text not null default 'pcs',
  cost_price numeric(14, 2) not null default 0,
  sell_price numeric(14, 2) not null default 0,
  stock integer not null default 0,
  min_stock integer not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at
  before update on public.products
  for each row execute function public.handle_updated_at();

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_name on public.products (lower(name));
create index if not exists idx_products_stock on public.products (stock, min_stock);

-- 2. TABEL TRANSACTIONS (Header Penjualan)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  subtotal numeric(14, 2) not null default 0,
  discount_type text not null default 'nominal' check (discount_type in ('nominal', 'percent')),
  discount_value numeric(14, 2) not null default 0,
  discount_amount numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  total_cost numeric(14, 2) not null default 0,
  profit numeric(14, 2) not null default 0,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'qris', 'kasbon')),
  amount_paid numeric(14, 2) not null default 0,
  change_amount numeric(14, 2) not null default 0,
  customer_name text default '',
  status text not null default 'completed' check (status in ('completed', 'void')),
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_created_at on public.transactions (created_at desc);
create index if not exists idx_transactions_status on public.transactions (status);
create index if not exists idx_transactions_payment_method on public.transactions (payment_method);

-- 3. TABEL TRANSACTION_ITEMS (Detail Item per Transaksi)
create table if not exists public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit text not null default 'pcs',
  qty integer not null default 1 check (qty > 0),
  cost_price numeric(14, 2) not null default 0,
  sell_price numeric(14, 2) not null default 0,
  subtotal numeric(14, 2) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_transaction_items_tx_id on public.transaction_items (transaction_id);
create index if not exists idx_transaction_items_product_id on public.transaction_items (product_id);

-- 4. TABEL RESTOCK_LOGS (Riwayat Barang Masuk)
create table if not exists public.restock_logs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  qty_added integer not null check (qty_added > 0),
  unit_cost numeric(14, 2) not null default 0,
  total_cost numeric(14, 2) not null default 0,
  source text not null default 'web' check (source in ('web', 'telegram')),
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_restock_logs_created_at on public.restock_logs (created_at desc);

-- 5. TABEL DEBTS (Buku Kasbon / Hutang Pelanggan)
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  transaction_id uuid references public.transactions(id) on delete set null,
  invoice_no text not null default '',
  original_amount numeric(14, 2) not null default 0,
  paid_amount numeric(14, 2) not null default 0,
  remaining_amount numeric(14, 2) not null default 0,
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid')),
  items_summary text not null default '',
  payments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists debts_updated_at on public.debts;
create trigger debts_updated_at
  before update on public.debts
  for each row execute function public.handle_updated_at();

create index if not exists idx_debts_status on public.debts (status);
create index if not exists idx_debts_customer on public.debts (lower(customer_name));

-- 6. TABEL SETTINGS (Profil & Pengaturan Warung)
create table if not exists public.settings (
  id text primary key default 'default',
  store_name text not null default 'ilyasviel_pos',
  address text not null default 'Jl. Raya Warung Sembako No. 12, Indonesia',
  phone text not null default '0812-3456-7890',
  receipt_footer text not null default 'Terima kasih sudah belanja di warung kami! Semoga berkah & sehat selalu.',
  telegram_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists settings_updated_at on public.settings;
create trigger settings_updated_at
  before update on public.settings
  for each row execute function public.handle_updated_at();

-- =====================================================================
-- Row Level Security (RLS)
-- Untuk penggunaan POS warung internal tanpa login kompleks, izinkan
-- akses menggunakan anon key. Jika nanti menambahkan Supabase Auth,
-- ubah policy `using (true)` menjadi `using (auth.role() = 'authenticated')`.
-- =====================================================================
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
alter table public.restock_logs enable row level security;
alter table public.debts enable row level security;
alter table public.settings enable row level security;

drop policy if exists "Allow all products" on public.products;
create policy "Allow all products" on public.products for all using (true) with check (true);

drop policy if exists "Allow all transactions" on public.transactions;
create policy "Allow all transactions" on public.transactions for all using (true) with check (true);

drop policy if exists "Allow all transaction_items" on public.transaction_items;
create policy "Allow all transaction_items" on public.transaction_items for all using (true) with check (true);

drop policy if exists "Allow all restock_logs" on public.restock_logs;
create policy "Allow all restock_logs" on public.restock_logs for all using (true) with check (true);

drop policy if exists "Allow all debts" on public.debts;
create policy "Allow all debts" on public.debts for all using (true) with check (true);

drop policy if exists "Allow all settings" on public.settings;
create policy "Allow all settings" on public.settings for all using (true) with check (true);

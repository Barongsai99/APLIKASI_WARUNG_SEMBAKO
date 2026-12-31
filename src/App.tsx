import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cloud,
  CloudOff,
  Package,
  Settings,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import type { MascotMood, NavTab } from './types';
import { PosProvider, usePosStore } from './store/usePosStore';
import { MascotWidget } from './components/mascot/MascotWidget';
import { PosPage } from './pages/PosPage';
import { InventoryPage } from './pages/InventoryPage';
import { DebtsPage } from './pages/DebtsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  color: string;
}> = [
  {
    id: 'pos',
    label: 'Kasir (POS)',
    shortLabel: 'Kasir',
    icon: ShoppingBag,
    color: 'bg-comic-yellow',
  },
  {
    id: 'inventory',
    label: 'Inventaris',
    shortLabel: 'Stok',
    icon: Package,
    color: 'bg-comic-blue',
  },
  {
    id: 'debts',
    label: 'Buku Kasbon',
    shortLabel: 'Kasbon',
    icon: BookOpen,
    color: 'bg-comic-red text-white',
  },
  {
    id: 'reports',
    label: 'Laporan',
    shortLabel: 'Laporan',
    icon: BarChart3,
    color: 'bg-comic-green',
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    shortLabel: 'Setelan',
    icon: Settings,
    color: 'bg-comic-purple',
  },
];

function AppShell() {
  const {
    products,
    debts,
    settings,
    syncMode,
    loading,
    mascotFlash,
    toasts,
    dismissToast,
  } = usePosStore();
  const [activeTab, setActiveTab] = useState<NavTab>('pos');
  const [cartCount, setCartCount] = useState(0);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.min_stock).length,
    [products]
  );

  const activeDebtCount = useMemo(
    () => debts.filter((d) => d.status !== 'paid').length,
    [debts]
  );

  const mascotState = useMemo<{ mood: MascotMood; message: string }>(() => {
    if (mascotFlash) {
      return { mood: 'success', message: mascotFlash.text };
    }
    if (activeTab === 'pos' && cartCount === 0 && lowStockCount === 0) {
      return {
        mood: 'empty_cart',
        message: 'Keranjang masih kosong nih! Yuk klik barang untuk mulai jualan!',
      };
    }
    if (lowStockCount > 0 && activeTab !== 'debts') {
      return {
        mood: 'low_stock',
        message: `Perhatian Bos! Ada ${lowStockCount} produk stoknya menipis/habis. Cek menu Stok ya!`,
      };
    }
    if (activeTab === 'debts' && activeDebtCount > 0) {
      return {
        mood: 'debt_alert',
        message: `Ada ${activeDebtCount} catatan kasbon belum lunas. Jangan lupa ditagih ramah ya!`,
      };
    }
    return {
      mood: 'idle',
      message: `Halo Bos! ${settings.store_name} siap melayani pembeli hari ini!`,
    };
  }, [mascotFlash, activeTab, cartCount, lowStockCount, activeDebtCount, settings.store_name]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
        <div className="comic-card-lg bg-comic-yellow p-6 text-center">
          <Store className="w-12 h-12 mx-auto stroke-[2.5] mb-2" />
          <h1 className="font-mega text-xl uppercase">ilyasviel_pos</h1>
          <p className="font-display font-bold text-sm mt-1">
            Memuat data warung...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 lg:w-64 shrink-0 flex-col bg-white border-r-4 border-black p-4 gap-4 sticky top-0 h-screen">
        {/* Brand Logo */}
        <div className="halftone-yellow border-[3px] border-black shadow-brutal p-3 flex items-center gap-2.5">
          <div className="w-10 h-10 bg-comic-red border-[3px] border-black flex items-center justify-center shrink-0">
            <Store className="w-6 h-6 text-white stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-extrabold text-base leading-tight truncate">
              {settings.store_name}
            </h1>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-black/75">
              Warung Sembako POS
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badge =
              item.id === 'inventory' && lowStockCount > 0
                ? lowStockCount
                : item.id === 'debts' && activeDebtCount > 0
                ? activeDebtCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 border-[3px] border-black font-display font-extrabold text-sm transition-all ${
                  active
                    ? `${item.color} shadow-brutal -translate-x-[1px] -translate-y-[1px]`
                    : 'bg-comic-bg hover:bg-white hover:shadow-brutal-sm'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-5 h-5 stroke-[2.5]" />
                  {item.label}
                </span>
                {badge > 0 && (
                  <span className="w-5 h-5 bg-comic-red text-white text-[10px] font-mono font-extrabold border-2 border-black flex items-center justify-center">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sync Status Footer */}
        <div className="border-t-[3px] border-black pt-3 flex items-center justify-between text-xs font-display font-bold">
          <span className="flex items-center gap-1.5">
            {syncMode === 'cloud' ? (
              <Cloud className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
            ) : (
              <CloudOff className="w-4 h-4 text-amber-600 stroke-[2.5]" />
            )}
            {syncMode === 'cloud' ? 'Cloud Sync' : 'Cache Lokal'}
          </span>
          <span className="font-mono text-[10px] bg-comic-bg border-2 border-black px-1.5 py-0.5">
            v1.0
          </span>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Mascot */}
        <header className="bg-comic-bg/95 backdrop-blur border-b-4 border-black px-3 sm:px-5 py-2.5 sticky top-0 z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex md:hidden items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-comic-yellow border-[3px] border-black shadow-brutal-sm flex items-center justify-center">
                <Store className="w-4 h-4 stroke-[2.5]" />
              </div>
              <h1 className="font-display font-extrabold text-base">
                {settings.store_name}
              </h1>
            </div>
            <span className="comic-badge bg-white text-[10px]">
              {syncMode === 'cloud' ? '☁ CLOUD' : '💾 LOKAL'}
            </span>
          </div>

          <div className="flex-1 max-w-2xl">
            <MascotWidget
              mood={mascotState.mood}
              message={mascotState.message}
              compact
            />
          </div>
        </header>

        {/* Active Page */}
        <main className="flex-1 p-3 sm:p-5">
          {activeTab === 'pos' && <PosPage onCartCountChange={setCartCount} />}
          {activeTab === 'inventory' && <InventoryPage />}
          {activeTab === 'debts' && <DebtsPage />}
          {activeTab === 'reports' && <ReportsPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t-4 border-black grid grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badge =
            item.id === 'inventory' && lowStockCount > 0
              ? lowStockCount
              : item.id === 'debts' && activeDebtCount > 0
              ? activeDebtCount
              : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center py-2 px-1 text-[10px] font-display font-extrabold border-r-2 last:border-r-0 border-black ${
                active ? item.color : 'bg-white text-neutral-700'
              }`}
            >
              <Icon className="w-5 h-5 stroke-[2.5] mb-0.5" />
              <span>{item.shortLabel}</span>
              {badge > 0 && (
                <span className="absolute top-1 right-2 w-4 h-4 bg-comic-red text-white text-[9px] font-mono font-extrabold border border-black flex items-center justify-center">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast Stack */}
      <div className="fixed top-4 right-4 z-[60] space-y-2 max-w-xs w-full pointer-events-none">
        {toasts.map((toast) => {
          const bg =
            toast.variant === 'success'
              ? 'bg-comic-green'
              : toast.variant === 'warning'
              ? 'bg-comic-yellow'
              : toast.variant === 'error'
              ? 'bg-comic-red text-white'
              : 'bg-comic-blue';
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto ${bg} border-[3px] border-black shadow-brutal px-3 py-2.5 flex items-start justify-between gap-2 text-xs font-display font-bold`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 opacity-80 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <PosProvider>
      <AppShell />
    </PosProvider>
  );
}

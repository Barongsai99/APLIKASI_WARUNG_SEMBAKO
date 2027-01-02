import { clearQrisImage, getQrisImage, saveQrisImage } from '../utils/qrisStorage';
import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Database,
  Download,
  RefreshCw,
  Send,
  Settings,
  Upload,
} from 'lucide-react';
import { downloadBackupJson, parseBackupJson, type BackupExportTarget } from '../lib/storage';
import { isSupabaseConfigured } from '../lib/supabase';
import { SettingsMenuNav, type SettingsTabId } from '../components/settings/SettingsMenuNav';
import { checkTelegramStatus, sendTelegramNotify } from '../lib/telegram';
import { usePosStore } from '../store/usePosStore';

export function SettingsPage() {
  const [activeView, setActiveView] = useState<'menu' | SettingsTabId>('menu');

  const [qrisSrc, setQrisSrc] = useState('/qris-warung.png');
  const [qrisMsg, setQrisMsg] = useState('');

  useEffect(() => {
    setQrisSrc(getQrisImage());
  }, []);

  const handleQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const saved = await saveQrisImage(file);
      setQrisSrc(saved);
      setQrisMsg('QRIS berhasil disimpan (aktif tanpa rebuild APK).');
    } catch (err) {
      setQrisMsg(err instanceof Error ? err.message : 'Gagal upload QRIS.');
    }
    e.target.value = '';
  };
  const {
    settings,
    products,
    transactions,
    restockLogs,
    debts,
    syncMode,
    syncPaused = false,
    setSyncPaused,
    syncError,
    refreshFromCloud,
    updateSettings,
    importBackup,
    pushToast,
  } = usePosStore();

  const [storeName, setStoreName] = useState(settings.store_name);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [receiptFooter, setReceiptFooter] = useState(settings.receipt_footer);
  const [telegramEnabled, setTelegramEnabled] = useState(settings.telegram_enabled);
  const [telegramStatus, setTelegramStatus] = useState<{
    configured: boolean;
    reachable: boolean;
  } | null>(null);
  const [testingBot, setTestingBot] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setStoreName(settings.store_name);
    setAddress(settings.address);
    setPhone(settings.phone);
    setReceiptFooter(settings.receipt_footer);
    setTelegramEnabled(settings.telegram_enabled);
  }, [settings]);

  useEffect(() => {
    checkTelegramStatus().then(setTelegramStatus);
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      store_name: storeName.trim() || 'ilyasviel_pos',
      address: address.trim(),
      phone: phone.trim(),
      receipt_footer: receiptFooter.trim(),
      telegram_enabled: telegramEnabled,
    });
  };

  const handleTestTelegram = async () => {
    setTestingBot(true);
    try {
      const res = await sendTelegramNotify({
        type: 'test',
        storeName: storeName || settings.store_name,
      });
      if (res.ok) {
        pushToast('Pesan tes berhasil dikirim ke Telegram!', 'success');
      } else {
        pushToast(res.error || 'Telegram Bot belum dikonfigurasi.', 'warning');
      }
    } finally {
      setTestingBot(false);
    }
  };

  const handleExport = async (target: BackupExportTarget = 'share') => {
    try {
      const mode = await downloadBackupJson(
        {
          products,
          transactions,
          restock_logs: restockLogs,
          debts,
          settings,
        },
        target
      );
      const msg =
        mode === 'native-documents'
          ? 'Backup tersimpan di Documents/WarungPOS!'
          : mode === 'native-share'
            ? 'Menu simpan/kirim backup terbuka!'
            : mode === 'web-share'
              ? 'File backup dibagikan!'
              : 'File backup JSON diunduh (browser).';
      pushToast(msg, 'success');
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      pushToast(`Gagal ekspor backup: ${detail}`, 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseBackupJson(file);
      if (
        window.confirm(
          `Restore ${parsed.products.length} produk & ${parsed.transactions.length} transaksi dari file JSON?`
        )
      ) {
        await importBackup(parsed);
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'File backup gagal dibaca.',
        'error'
      );
    } finally {
      e.target.value = '';
    }
  };

  const menuItems: Array<{
    id: SettingsTabId;
    title: string;
    subtitle: string;
    badge: string;
    badgeClass: string;
  }> = [
    {
      id: 'cloud',
      title: 'Cloud & Sync Supabase',
      subtitle: 'Status koneksi cloud, sinkron ulang, jeda/aktifkan sync',
      badge: syncMode === 'cloud' ? (syncPaused ? 'DIJEDA' : 'TERHUBUNG') : 'LOKAL',
      badgeClass: syncMode === 'cloud' ? (syncPaused ? 'bg-comic-yellow' : 'bg-comic-green') : 'bg-neutral-200',
    },
    {
      id: 'telegram',
      title: 'Telegram Bot',
      subtitle: 'Notifikasi transaksi otomatis & tes kirim pesan',
      badge: telegramStatus?.configured ? 'AKTIF' : 'BELUM SET',
      badgeClass: telegramStatus?.configured ? 'bg-comic-green' : 'bg-comic-yellow',
    },
    {
      id: 'profile',
      title: 'Profil Warung & Struk',
      subtitle: 'Nama warung, WhatsApp, alamat, pesan kaki struk',
      badge: 'EDIT',
      badgeClass: 'bg-white',
    },
    {
      id: 'backup',
      title: 'Backup & Restore JSON',
      subtitle: 'Export, simpan ke Documents, unduh, atau import JSON',
      badge: 'JSON',
      badgeClass: 'bg-comic-blue text-white',
    },
    {
      id: 'qris',
      title: 'QRIS & Reset Data',
      subtitle: 'Ganti gambar QRIS warung & pengaturan lanjutan',
      badge: 'QRIS',
      badgeClass: 'bg-comic-yellow',
    },
  ];

  const activeMeta = menuItems.find((m) => m.id === activeView);

  const qrisFileInputRef = useRef<HTMLInputElement | null>(null);
  const [qrisPreview, setQrisPreview] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('ilyasviel_qris_image') ||
        localStorage.getItem('warung_qris_image') ||
        '/qris-warung.png'
      );
    } catch {
      return '/qris-warung.png';
    }
  });
  const [qrisStatusMsg, setQrisStatusMsg] = useState<string>('');

  const handleUploadQrisFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setQrisStatusMsg('Pilih file gambar (PNG/JPG/WEBP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setQrisStatusMsg('Ukuran gambar maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      try {
        localStorage.setItem('ilyasviel_qris_image', result);
        localStorage.setItem('warung_qris_image', result);
      } catch {
        // abaikan jika kuota storage penuh
      }
      setQrisPreview(result);
      setQrisStatusMsg('Gambar QRIS berhasil disimpan (aktif tanpa rebuild APK).');
    };
    reader.onerror = () => {
      setQrisStatusMsg('Gagal membaca file gambar QRIS.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetQrisFile = () => {
    try {
      localStorage.removeItem('ilyasviel_qris_image');
      localStorage.removeItem('warung_qris_image');
    } catch {
      // abaikan
    }
    setQrisPreview('/qris-warung.png');
    setQrisStatusMsg('QRIS dikembalikan ke bawaan.');
  };

  return (
    <div className="space-y-4 pb-20 lg:pb-6 max-w-4xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {activeView !== 'menu' && (
            <button
              type="button"
              onClick={() => setActiveView('menu')}
              className="comic-btn-sm bg-white px-3 py-1.5 text-xs font-extrabold"
            >
              ← Kembali
            </button>
          )}
          <Settings className="w-5 h-5 stroke-[2.5]" />
          <h2 className="font-display font-extrabold text-lg uppercase">
            {activeView === 'menu' ? 'Setelan' : activeMeta?.title ?? 'Setelan'}
          </h2>
        </div>
      </div>

      {activeView === 'menu' && (
        <div className="space-y-2.5">
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className="w-full rounded-xl border-[3px] border-black bg-white px-4 py-3.5 shadow-[3px_3px_0px_#000] flex items-center justify-between gap-3 text-left hover:bg-[#FFFDF0] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0px_#000] transition-all"
            >
              <div className="min-w-0">
                <div className="font-display font-extrabold text-sm uppercase truncate">
                  {item.title}
                </div>
                <div className="text-xs text-neutral-600 truncate">
                  {item.subtitle}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`comic-badge ${item.badgeClass}`}>{item.badge}</span>
                <span className="font-mono font-bold text-base">&gt;</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {activeView === 'cloud' && (
        <div className="comic-card p-4 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {isSupabaseConfigured && syncMode === 'cloud' ? (
                <Cloud className="w-5 h-5 stroke-[2.5] text-emerald-600" />
              ) : (
                <CloudOff className="w-5 h-5 stroke-[2.5] text-amber-600" />
              )}
              <h3 className="font-display font-extrabold text-sm uppercase">
                Supabase Cloud DB
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`comic-badge ${
                  syncMode === 'cloud'
                    ? 'bg-comic-green'
                    : syncMode === 'error'
                    ? 'bg-comic-red text-white'
                    : 'bg-comic-yellow'
                }`}
              >
                {syncMode === 'cloud'
                  ? syncPaused
                    ? 'DIJEDA'
                    : 'TERHUBUNG'
                  : syncMode === 'syncing'
                  ? 'SYNC...'
                  : syncMode === 'error'
                  ? 'ERROR'
                  : 'MODE LOKAL'}
              </span>
              <button
                type="button"
                onClick={() => setSyncPaused?.(!syncPaused)}
                className="px-3 py-1.5 rounded border-[2px] border-black text-xs font-bold bg-white"
              >
                {syncPaused ? 'Aktifkan Sync' : 'Matikan Sync'}
              </button>
            </div>
          </div>
          <p className="text-xs text-neutral-600 leading-snug">
            {isSupabaseConfigured
              ? 'Environment VITE_SUPABASE_URL terdeteksi. Data tersinkron ke cloud & tetap di-cache di browser.'
              : 'Belum dikonfigurasi. Tambahkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY di Vercel/.env untuk Cloud Sync.'}
          </p>
          {syncError && (
            <p className="text-[11px] font-mono text-comic-red bg-comic-red/10 p-1.5 border-2 border-comic-red">
              {syncError}
            </p>
          )}
          <button
            type="button"
            onClick={() => refreshFromCloud()}
            className="comic-btn-sm bg-comic-blue px-3 py-1.5 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 stroke-[2.5]" />
            Sinkron Ulang
          </button>
        </div>
      )}

      {activeView === 'telegram' && (
        <div className="comic-card p-4 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5 stroke-[2.5] text-sky-600" />
              <h3 className="font-display font-extrabold text-sm uppercase">
                Telegram Bot
              </h3>
            </div>
            <span
              className={`comic-badge ${
                telegramStatus?.configured ? 'bg-comic-green' : 'bg-comic-yellow'
              }`}
            >
              {telegramStatus?.configured ? 'AKTIF' : 'BELUM SET'}
            </span>
          </div>
          <p className="text-xs text-neutral-600 leading-snug">
            {telegramStatus?.configured
              ? 'Token & Chat ID pemilik aktif di server. Notifikasi otomatis & perintah /hari /stok /tambah siap.'
              : 'Set TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID di Vercel Environment Variables agar notifikasi & webhook aktif.'}
          </p>
          <button
            type="button"
            onClick={handleTestTelegram}
            disabled={testingBot}
            className="comic-btn-sm bg-comic-yellow px-3 py-1.5 text-xs"
          >
            <Send className="w-3.5 h-3.5 stroke-[2.5]" />
            {testingBot ? 'Mengirim...' : 'Kirim Pesan Tes'}
          </button>
        </div>
      )}

      {activeView === 'profile' && (
        <form
          onSubmit={handleSaveSettings}
          className="comic-card p-4 sm:p-5 bg-white space-y-3"
        >
          <h3 className="font-display font-extrabold text-sm uppercase border-b-2 border-black pb-2">
            Profil Warung & Struk
          </h3>
          <div>
            <label className="block text-xs font-bold uppercase mb-1">Nomor WhatsApp</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="comic-input w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase mb-1">Alamat Warung</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="comic-input w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase mb-1">Pesan Kaki Struk</label>
            <textarea
              rows={3}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="comic-input w-full"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={telegramEnabled}
              onChange={(e) => setTelegramEnabled(e.target.checked)}
            />
            Kirim notifikasi transaksi & restock otomatis ke Telegram
          </label>
          <button
            type="submit"
           
            className="comic-btn bg-comic-green px-4 py-2 text-xs font-extrabold"
          >
            Simpan Pengaturan
          </button>
        </form>
      )}

      {activeView === 'backup' && (
        <div className="comic-card p-4 bg-white space-y-2.5">
          <h3 className="font-display font-extrabold text-sm uppercase border-b-2 border-black pb-2">
            Backup & Restore JSON
          </h3>
          <p className="text-xs text-neutral-600">
            Simpan salinan cadangan produk, transaksi, riwayat restock, dan buku kasbon ke file JSON.
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button type="button" onClick={() => handleExport('share')} className="comic-btn bg-comic-yellow py-2.5 text-xs font-extrabold">
              Export (Drive / Share)
            </button>
            <button type="button" onClick={() => handleExport('documents')} className="comic-btn bg-neutral-100 py-2.5 text-xs font-extrabold">
              Simpan ke Documents
            </button>
            <button type="button" onClick={() => handleExport('download')} className="comic-btn bg-neutral-100 py-2.5 text-xs font-extrabold">
              Unduh File
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="comic-btn bg-comic-blue text-white py-2.5 text-xs font-extrabold">
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>
      )}

      {activeView === 'qris' && (
        <div className="comic-card p-4 bg-white space-y-3">
          <h3 className="font-display font-extrabold text-sm uppercase border-b-2 border-black pb-2">
            Gambar QRIS Warung
          </h3>
          
          <div className="flex flex-col items-center gap-3 p-3 border-2 border-black rounded-xl bg-neutral-50">
            <img
              src={qrisPreview}
              alt="Preview QRIS Warung"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
              className="max-h-56 w-auto object-contain border-2 border-black rounded-lg bg-white p-1"
            />
            <input
              ref={qrisFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadQrisFile}
              className="hidden"
            />
            <div className="flex flex-wrap items-center justify-center gap-2 w-full">
              <button
                type="button"
                onClick={() => qrisFileInputRef.current?.click()}
                className="comic-btn bg-comic-yellow px-4 py-2 text-xs font-extrabold"
              >
                Upload Gambar QRIS
              </button>
              <button
                type="button"
                onClick={handleResetQrisFile}
                className="comic-btn bg-white px-3 py-2 text-xs font-extrabold"
              >
                Reset Default
              </button>
            </div>
            {qrisStatusMsg && (
              <p className="text-xs font-bold text-emerald-700 text-center">
                {qrisStatusMsg}
              </p>
            )}
          </div>

        </div>
      )}
    </div>
  );
}

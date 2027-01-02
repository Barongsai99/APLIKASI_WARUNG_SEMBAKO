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
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTabId>('cloud');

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

  return (
    <div className="space-y-4 pb-20 lg:pb-6 max-w-4xl">
<div className="mb-2"><SettingsMenuNav activeTab={activeSettingsTab} onChange={setActiveSettingsTab} syncPaused={syncPaused} /></div>
      
      <div className="flex items-center gap-2">
        <Settings className="w-5 h-5 stroke-[2.5]" />
        <h2 className="font-display font-extrabold text-lg uppercase">
          Pengaturan Warung & Backup
        </h2>
      </div>

      {/* Connection Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Supabase Status */}
        <div className="comic-card p-4 bg-white space-y-2.5">
          <div className="flex items-center justify-between">
            {activeSettingsTab === 'cloud' && (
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
)}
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
                ? (syncPaused ? 'DIJEDA' : 'TERHUBUNG')
                : syncMode === 'syncing'
                ? 'SYNC...'
                : syncMode === 'error'
                ? 'ERROR'
                : 'MODE LOKAL'}
            </span>
          
              <button type="button" onClick={() => setSyncPaused?.(!syncPaused)} className="px-3 py-1.5 rounded border text-xs font-bold">{syncPaused ? 'Aktifkan Sync' : 'Matikan Sync'}</button></div>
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


        {/* Telegram Status */}
        <div className="comic-card p-4 bg-white space-y-2.5">
          {activeSettingsTab === 'telegram' && (
          <div className=\"comic-card p-4 bg-white space-y-2.5\">
            <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5 stroke-[2.5] text-sky-600" />
              <h3 className="font-display font-extrabold text-sm uppercase">
                Telegram Bot
              </h3>
            </div>
}
            <span
              className={`comic-badge ${
                telegramStatus?.configured
                  ? 'bg-comic-green'
                  : 'bg-comic-yellow'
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
      </div>

      {/* Store Profile Form */}
      <form
        onSubmit={handleSaveSettings}
        className="comic-card p-4 sm:p-5 bg-white space-y-3"
      >
        <h3 className="font-display font-extrabold text-sm uppercase border-b-[3px] border-black pb-2">
          Profil Warung & Struk
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeSettingsTab === 'profile' && (
<div>
            <label className="block text-xs font-display font-extrabold uppercase mb-1">
              Nama Warung
            </label>
            <input
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="comic-input text-sm"
            />
          </div>
)}
          <div>
            <label className="block text-xs font-display font-extrabold uppercase mb-1">
              Nomor WhatsApp
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="comic-input text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-display font-extrabold uppercase mb-1">
            Alamat Warung
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="comic-input text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-display font-extrabold uppercase mb-1">
            Pesan Kaki Struk
          </label>
          <textarea
            rows={2}
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="comic-input text-sm resize-none"
          />
        </div>

        <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={telegramEnabled}
            onChange={(e) => setTelegramEnabled(e.target.checked)}
            className="w-4 h-4 accent-black border-2 border-black"
          />
          <span className="text-xs font-display font-bold">
            Kirim notifikasi transaksi & restock otomatis ke Telegram
          </span>
        </label>

        <div className="pt-1">
          <button
            type="submit"
            className="comic-btn bg-comic-green px-5 py-2 text-sm"
          >
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Backup & Demo Data */}
      <div className="comic-card p-4 sm:p-5 bg-white space-y-3">
        {activeSettingsTab === 'backup' && (
<div className="flex items-center gap-2 border-b-[3px] border-black pb-2">
          <Database className="w-4 h-4 stroke-[2.5]" />
          <h3 className="font-display font-extrabold text-sm uppercase">
            Backup Ganda (JSON)
          </h3>
        </div>
)}
        <p className="text-xs text-neutral-600">
          Simpan salinan cadangan produk, transaksi, riwayat restock, dan buku kasbon ke file JSON agar data aman meskipun ganti HP atau internet terputus.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => handleExport('share')}
            className="comic-btn bg-comic-yellow px-4 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            Export (Drive / Share)
          </button>

          <button
            type="button"
            onClick={() => handleExport('documents')}
            className="comic-btn bg-white px-4 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            Simpan ke Documents
          </button>

          <button
            type="button"
            onClick={() => handleExport('download')}
            className="comic-btn bg-neutral-100 px-4 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            Unduh File
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="comic-btn bg-comic-blue px-4 py-2.5 text-sm flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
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
      {activeSettingsTab === 'qris' && (
<div className="border-4 border-black bg-white p-4 space-y-3 shadow-brutal">
        <h3 className="font-display font-extrabold text-sm uppercase">Gambar QRIS Warung</h3>
        <div className="border-2 border-black p-2 bg-white flex justify-center">
          <img src={qrisSrc} alt="Preview QRIS" className="max-h-52 object-contain" />
        </div>
        <input type="file" accept="image/*" onChange={handleQrisUpload} className="block w-full text-xs" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-gray-600">{qrisMsg}</span>
          <button
            type="button"
            onClick={() => {
              clearQrisImage();
              setQrisSrc(getQrisImage());
              setQrisMsg('Dikembalikan ke default.');
            }}
            className="px-3 py-1.5 border-2 border-black text-xs font-bold uppercase bg-gray-100"
          >
            Reset
          </button>
        </div>
      </div>
)}

      </div>
  );
}

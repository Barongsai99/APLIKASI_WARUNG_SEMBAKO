import type {
  BackupPayload,
  DebtRecord,
  Product,
  RestockLog,
  StoreSettings,
  Transaction,
} from '../types';
import { DEFAULT_SETTINGS } from './seedData';

const KEYS = {
  products: 'ilyasviel_pos_products',
  transactions: 'ilyasviel_pos_transactions',
  restockLogs: 'ilyasviel_pos_restock_logs',
  debts: 'ilyasviel_pos_debts',
  settings: 'ilyasviel_pos_settings',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Gagal menyimpan cache localStorage:', err);
  }
}

export const localCache = {
  getProducts: (): Product[] => readJson<Product[]>(KEYS.products, []),
  setProducts: (data: Product[]) => writeJson(KEYS.products, data),

  getTransactions: (): Transaction[] => readJson<Transaction[]>(KEYS.transactions, []),
  setTransactions: (data: Transaction[]) => writeJson(KEYS.transactions, data),

  getRestockLogs: (): RestockLog[] => readJson<RestockLog[]>(KEYS.restockLogs, []),
  setRestockLogs: (data: RestockLog[]) => writeJson(KEYS.restockLogs, data),

  getDebts: (): DebtRecord[] => readJson<DebtRecord[]>(KEYS.debts, []),
  setDebts: (data: DebtRecord[]) => writeJson(KEYS.debts, data),

  getSettings: (): StoreSettings =>
    readJson<StoreSettings>(KEYS.settings, DEFAULT_SETTINGS),
  setSettings: (data: StoreSettings) => writeJson(KEYS.settings, data),
};

export type BackupExportTarget = 'share' | 'documents' | 'download';

export async function downloadBackupJson(
  payload: Omit<BackupPayload, 'app' | 'version' | 'exported_at'>,
  target: BackupExportTarget = 'share'
): Promise<'native-share' | 'native-documents' | 'web-share' | 'download'> {
  const fullPayload: BackupPayload = {
    app: 'ilyasviel_pos',
    version: 1,
    exported_at: new Date().toISOString(),
    ...payload,
  };
  const jsonText = JSON.stringify(fullPayload, null, 2);
  const filename = `backup-warung-${new Date().toISOString().slice(0, 10)}.json`;

  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  const isNative = Boolean(win.Capacitor?.isNativePlatform?.());

  if (isNative && target !== 'download') {
    const dynamicImport = new Function('specifier', 'return import(specifier);') as (
      specifier: string
    ) => Promise<Record<string, unknown>>;
    const fsMod = (await dynamicImport('@capacitor/filesystem').catch(() => null)) as {
      Filesystem?: {
        writeFile: (opts: {
          path: string;
          data: string;
          directory: unknown;
          recursive?: boolean;
        }) => Promise<{ uri?: string }>;
      };
      Directory?: { Cache: unknown; Documents: unknown };
    } | null;
    const shareMod = (await dynamicImport('@capacitor/share').catch(() => null)) as {
      Share?: {
        share: (opts: {
          title: string;
          text: string;
          url: string;
          dialogTitle: string;
        }) => Promise<void>;
      };
    } | null;

    if (fsMod?.Filesystem && fsMod?.Directory) {
      const bytes = new TextEncoder().encode(jsonText);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Data = btoa(binary);

      if (target === 'documents') {
        await fsMod.Filesystem.writeFile({
          path: `WarungPOS/${filename}`,
          data: base64Data,
          directory: fsMod.Directory.Documents,
          recursive: true,
        });
        return 'native-documents';
      }

      const writeRes = await fsMod.Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: fsMod.Directory.Cache,
      });

      if (shareMod?.Share && writeRes?.uri) {
        await shareMod.Share.share({
          title: 'Backup POS Warung',
          text: 'Salinan cadangan JSON aplikasi POS Warung',
          url: writeRes.uri,
          dialogTitle: 'Simpan atau kirim file backup JSON',
        });
        return 'native-share';
      }
    }
  }

  if (target === 'share') {
    try {
      const file = new File([jsonText], filename, { type: 'application/json' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({ files: [file], title: filename });
        return 'web-share';
      }
    } catch {
      // lanjut ke fallback download browser
    }
  }

  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'download';
}

export async function parseBackupJson(file: File): Promise<BackupPayload> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<BackupPayload>;
  if (!parsed || !Array.isArray(parsed.products)) {
    throw new Error('Format file backup JSON tidak valid.');
  }
  return {
    app: 'ilyasviel_pos',
    version: parsed.version ?? 1,
    exported_at: parsed.exported_at ?? new Date().toISOString(),
    products: parsed.products,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    restock_logs: Array.isArray(parsed.restock_logs) ? parsed.restock_logs : [],
    debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    settings: parsed.settings ?? DEFAULT_SETTINGS,
  };
}

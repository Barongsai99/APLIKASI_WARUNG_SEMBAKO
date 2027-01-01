const QRIS_STORAGE_KEY = 'warung_qris_image_v1';
export const DEFAULT_QRIS_IMAGE = '/qris-warung.png';

export function getQrisImage(): string {
  try {
    const saved = localStorage.getItem(QRIS_STORAGE_KEY);
    return saved && saved.startsWith('data:image/') ? saved : DEFAULT_QRIS_IMAGE;
  } catch {
    return DEFAULT_QRIS_IMAGE;
  }
}

export function saveQrisImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (PNG/JPG/WEBP).'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      reject(new Error('Ukuran gambar maks 2 MB agar tetap ringan.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) {
        reject(new Error('Gagal membaca gambar QRIS.'));
        return;
      }
      try {
        localStorage.setItem(QRIS_STORAGE_KEY, result);
      } catch {
        reject(new Error('Penyimpanan lokal penuh untuk gambar QRIS.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Gagal memproses file QRIS.'));
    reader.readAsDataURL(file);
  });
}

export function clearQrisImage(): void {
  try {
    localStorage.removeItem(QRIS_STORAGE_KEY);
  } catch {
    // abaikan error storage
  }
}

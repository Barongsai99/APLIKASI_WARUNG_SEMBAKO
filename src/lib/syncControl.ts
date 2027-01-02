const SYNC_PAUSE_KEY = 'ilyasviel_pos_sync_paused';

export function isSyncPaused(): boolean {
  try {
    return localStorage.getItem(SYNC_PAUSE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSyncPaused(paused: boolean): void {
  try {
    localStorage.setItem(SYNC_PAUSE_KEY, paused ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('pos-sync-mode-changed', { detail: { paused } }));
  } catch {
    // abaikan jika storage diblokir
  }
}

export function toggleSyncPaused(): boolean {
  const next = !isSyncPaused();
  setSyncPaused(next);
  return next;
}

export function canAutoSync(): boolean {
  return !isSyncPaused();
}

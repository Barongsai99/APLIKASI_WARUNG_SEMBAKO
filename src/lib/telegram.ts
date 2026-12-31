export async function checkTelegramStatus(): Promise<{
  configured: boolean;
  reachable: boolean;
}> {
  try {
    const res = await fetch('/api/notify', { method: 'GET' });
    if (!res.ok) return { configured: false, reachable: false };
    const data = (await res.json()) as { configured?: boolean };
    return { configured: Boolean(data.configured), reachable: true };
  } catch {
    return { configured: false, reachable: false };
  }
}

export async function sendTelegramNotify(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; skipped?: boolean }> {
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      skipped?: boolean;
    };
    return {
      ok: Boolean(data.ok),
      error: data.error,
      skipped: data.skipped,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Endpoint /api/notify belum aktif.',
    };
  }
}

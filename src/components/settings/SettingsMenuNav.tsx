import React from 'react';

export type SettingsTabId =
  | 'cloud'
  | 'telegram'
  | 'profile'
  | 'backup'
  | 'qris';

interface Props {
  activeTab: SettingsTabId;
  onChange: (tab: SettingsTabId) => void;
  syncPaused?: boolean;
}

const ITEMS: { id: SettingsTabId; label: string; hint: string }[] = [
  { id: 'cloud', label: 'Cloud & Sync', hint: 'Supabase' },
  { id: 'telegram', label: 'Telegram Bot', hint: 'Notif' },
  { id: 'profile', label: 'Profil & Struk', hint: 'Toko' },
  { id: 'backup', label: 'Backup JSON', hint: 'Ekspor/Impor' },
  { id: 'qris', label: 'QRIS & Reset', hint: 'Gambar' },
];

export const SettingsMenuNav: React.FC<Props> = ({
  activeTab,
  onChange,
  syncPaused,
}) => {
  return (
    <div className="mb-4 flex flex-wrap gap-2 rounded-xl border-2 border-black bg-white p-2">
      {ITEMS.map((item) => {
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`flex items-center gap-1.5 rounded-lg border-2 border-black px-3 py-1.5 text-xs font-black transition ${
              active
                ? 'bg-amber-300 text-black shadow-[2px_2px_0_#000]'
                : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
            }`}
          >
            <span>{item.label}</span>
            {item.id === 'cloud' && syncPaused && (
              <span className="rounded bg-black px-1.5 py-0.5 text-[10px] text-amber-300">
                DIJEDA
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

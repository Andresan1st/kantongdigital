import { create } from 'zustand';
import type { Db } from '@/db/client';
import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from '@/repositories/settingsRepo';
import { jakartaToday } from '@/utils/date';

interface AppState {
  settings: Settings;
  settingsLoaded: boolean;
  /** Bumped after every write so screens re-query SQLite. */
  dataVersion: number;
  /** Today in Asia/Jakarta. */
  today: string;
  bump: () => void;
  refreshToday: () => void;
  loadSettings: (db: Db) => Promise<void>;
  updateSettings: (db: Db, patch: Partial<Settings>) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  settingsLoaded: false,
  dataVersion: 0,
  today: jakartaToday(),
  bump: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
  refreshToday: () => set({ today: jakartaToday() }),
  loadSettings: async (db) => set({ settings: await getSettings(db), settingsLoaded: true }),
  updateSettings: async (db, patch) => {
    // Optimistic, so controlled inputs do not jump while SQLite writes.
    set({ settings: { ...get().settings, ...patch } });
    try {
      await saveSettings(db, patch);
    } catch (e) {
      set({ settings: await getSettings(db) });
      throw e;
    }
  },
}));

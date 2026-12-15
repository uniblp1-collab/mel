import { create } from 'zustand';
import { notifyDataChanged } from './syncStore';
import { db } from '../db/db';
import type { Settings } from '../types';

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
}

const defaultSettings: Settings = {
  id: 'main',
  units: 'kg',
  sex: 'male',
  theme: 'system',
  weeklyGoal: 3,
  targetWeightKg: null,
};

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: defaultSettings,
  loaded: false,
  load: async () => {
    const s = await db.settings.get('main');
    set({ settings: { ...defaultSettings, ...s }, loaded: true });
  },
  update: async (patch) => {
    const next = await db.transaction('rw', db.settings, async () => {
      const current = await db.settings.get('main');
      const value = { ...defaultSettings, ...current, ...patch };
      await db.settings.put(value);
      return value;
    });
    set({ settings: next });

    notifyDataChanged();
  },
}));

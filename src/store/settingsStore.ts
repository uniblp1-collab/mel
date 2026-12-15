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

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: defaultSettings,
  loaded: false,
  load: async () => {
    const s = await db.settings.get('main');
    set({ settings: { ...defaultSettings, ...s }, loaded: true });
  },
  update: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await db.settings.put(next);
    notifyDataChanged();
  },
}));

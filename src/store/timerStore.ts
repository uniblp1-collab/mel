import type { TimerLink } from '../lib/wodTimer';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TimerRecord } from '../types';

export type Mode = TimerRecord['mode'];
export const defaults = {
  mode: 'amrap' as Mode,
  prepEnabled: true,
  amrapMin: 12,
  amrapSec: 0,
  emomInterval: 60,
  emomRounds: 10,
  tabWork: 20,
  tabRest: 10,
  tabRounds: 8,
};
type Config = typeof defaults;

// Existing presets contain fields for every mode. Only restore the active timer's controls.
export function applyPreset(current: Config, preset: Config): Config {
  if (preset.mode !== current.mode) return current;
  const next = { ...current, prepEnabled: preset.prepEnabled };
  switch (current.mode) {
    case 'amrap':
      return { ...next, amrapMin: preset.amrapMin, amrapSec: preset.amrapSec };
    case 'emom':
      return { ...next, emomInterval: preset.emomInterval, emomRounds: preset.emomRounds };
    case 'tabata':
      return { ...next, tabWork: preset.tabWork, tabRest: preset.tabRest, tabRounds: preset.tabRounds };
    case 'fortime':
      return next;
  }
}

interface Session {
  link?: TimerLink;
  id: string;
  status: 'running' | 'paused' | 'done';
  base: number;
  startedAt: number;
  config: Config;
}

export function elapsed(s: Session | null) {
  if (!s) return 0;
  return s.base + (s.status === 'running' ? Math.max(0, Date.now() - s.startedAt) : 0);
}

export function duration(c: Config) {
  switch (c.mode) {
    case 'amrap':
      return c.amrapMin * 60 + c.amrapSec;
    case 'emom':
      return c.emomInterval * c.emomRounds;
    case 'tabata':
      return (c.tabWork + c.tabRest) * c.tabRounds - c.tabRest;
    default:
      return Infinity;
  }
}

interface TimerState {
  session: Session | null;
  presets: { name: string; config: Config }[];
  start: (config: Config, link?: TimerLink) => void;
  pause: () => void;
  resume: () => void;
  finish: () => void;
  reset: () => void;
}

// Persist transitions only. Frames never increment or write the clock.
export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      session: null,
      presets: [],
      start(config, link) {
        if (get().session || duration(config) <= 0) return;
        set({
          session: {
            id: crypto.randomUUID(),
            config,
            link,
            status: 'running',
            base: config.prepEnabled ? -10000 : 0,
            startedAt: Date.now(),
          },
        });
      },
      pause() {
        const s = get().session;
        if (s?.status !== 'running') return;
        const base = elapsed(s);
        if (base >= duration(s.config) * 1000) return get().finish();
        set({ session: { ...s, status: 'paused', base } });
      },
      resume() {
        const s = get().session;
        if (s?.status === 'paused') set({ session: { ...s, status: 'running', startedAt: Date.now() } });
      },
      finish() {
        const s = get().session;
        if (!s || s.status === 'done') return;
        const base = Math.max(0, Math.min(elapsed(s), duration(s.config) * 1000));
        set({ session: { ...s, status: 'done', base } });
      },
      reset: () => set({ session: null }),
    }),
    { name: '45rep-timer-v1' },
  ),
);

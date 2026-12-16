import { create } from 'zustand';
import type { Workout } from '../types';
import { groupKey } from './pr';
import { compare, scoreText } from './benchmarks';
import { exerciseKey } from './strengthProgress';
import { performed } from './strength';

export const useRecordNotice = create<{ lines: string[] }>(() => ({ lines: [] }));
export function announce(lines: string[]) {
  useRecordNotice.setState({ lines });
}

// Compare the best attempt of the entire new session to the existing journal.
// An initial attempt, a tie and a second block in a first session are not improvements.
export function improvements(history: Workout[], entries: Workout[], names: Map<string, string>) {
  const fresh = new Set(entries.map((w) => w.id));
  const existing = history.filter((w) => !w.deleted && !fresh.has(w.id));
  function scores(rows: Workout[]) {
    const map = new Map<string, Workout>();
    for (const w of rows) {
      if (w.durationOnly) continue;
      if (w.format === 'Strength') {
        for (const s of performed(w)) {
          const key = exerciseKey(w) + ':' + s.reps;
          if (!map.has(key) || map.get(key)!.result.weightKg! < s.weightKg!)
            map.set(key, { ...w, result: s });
        }
      } else if (scoreText(w) !== '—') {
        const key = groupKey(w);
        const before = map.get(key);
        if (!before || compare(w, before) > 0) map.set(key, w);
      }
    }
    return map;
  }
  const prior = scores(existing);
  const lines: string[] = [];
  for (const [key, w] of scores(entries)) {
    const old = prior.get(key);
    if (!old || compare(w, old) <= 0) continue;
    const name = names.get(w.id) ?? w.customName ?? 'Комплекс';
    lines.push(
      name + ' · ' + (w.scaling === 'rx' ? 'Rx' : 'Scaled') + ' · ' + scoreText(old) + ' → ' + scoreText(w),
    );
  }
  return lines;
}

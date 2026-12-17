import type { Attendance, Membership, Workout } from '../types';
import { isCountable } from './membership';
import { chronological, compare, scoreText, variant } from './benchmarks';
import { performed } from './strength';

export function visitCosts(
  workouts: Workout[],
  attendance: Attendance[],
  passes: Membership[],
  year: number,
  today: string,
) {
  const visits = [...workouts.filter((w) => !w.parentWorkoutId && isCountable(w)), ...attendance].filter(
    (v) => !v.deleted && v.date <= today,
  );
  const count = new Map<string, { all: number; year: number }>();
  let annual = 0;
  for (const v of visits) {
    const selected = v.date.startsWith(year + '-');
    if (selected) annual++;
    if (!v.membershipId) continue;
    const item = count.get(v.membershipId) ?? { all: 0, year: 0 };
    item.all++;
    if (selected) item.year++;
    count.set(v.membershipId, item);
  }
  const totals = new Map<string, { amount: number; visits: number }>();
  let missing = annual;
  const items = passes.flatMap((pass) => {
    const n = count.get(pass.id);
    if (pass.deleted || !n?.year || pass.price == null || !Number.isFinite(pass.price) || pass.price < 0)
      return [];
    const currency = pass.currency || 'RUB';
    const unit = pass.price / n.all;
    const sum = totals.get(currency) ?? { amount: 0, visits: 0 };
    sum.visits += n.year;
    sum.amount += unit * n.year;
    totals.set(currency, sum);
    missing -= n.year;
    return [{ pass, unit, currency, ...n }];
  });
  return { totals, items, missing };
}

// One best result per day. Use the last earlier year as a baseline if available.
export function progressMap(workouts: Workout[], year: number, today: string) {
  const bySeries = new Map<string, Workout[]>();
  const start = year + '-01-01',
    end = year + '-12-31';
  for (const w of workouts) {
    if (w.deleted || w.durationOnly || w.date > today || w.date > end || (!w.wodId && !w.customName?.trim()))
      continue;
    const results = w.format === 'Strength' ? performed(w) : [w.result];
    for (const result of results) {
      const row: Workout = { ...w, result };
      if (scoreText(row) === '—' || (row.resultType === 'time' && !row.result.timeSeconds)) continue;
      const key = JSON.stringify([w.wodId, w.wodId ? null : w.customName?.trim(), variant(row)]);
      const list = bySeries.get(key) ?? [];
      list.push(row);
      bySeries.set(key, list);
    }
  }
  const pairs = [];
  let missing = 0;
  for (const entries of bySeries.values()) {
    const days = new Map<string, Workout>();
    for (const w of entries.sort(chronological)) {
      const current = days.get(w.date);
      if (!current || compare(w, current) > 0) days.set(w.date, w);
    }
    const list = Array.from(days.values());
    const last = list.at(-1)!;
    if (last.date < start) continue;
    const first = list.findLast((w) => w.date < start) ?? list[0];
    if (first.date === last.date) {
      missing++;
      continue;
    }
    pairs.push({ first, last, trend: Math.sign(compare(last, first)) });
  }
  return { pairs: pairs.sort((a, b) => chronological(b.last, a.last)), missing };
}

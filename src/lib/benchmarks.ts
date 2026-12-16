import { WOD_FORMATS, type Workout } from '../types';
import { formatResult } from './format';

type Attempt = Pick<Workout, 'format' | 'resultType' | 'result' | 'scaling'>;

export function variant(w: Attempt) {
  return [w.scaling, w.format, w.resultType, w.resultType === 'weight_reps' ? w.result.reps : ''].join('-');
}

export function variantLabel(w: Attempt) {
  const format = WOD_FORMATS.find((f) => f.value === w.format)?.label ?? w.format;
  const unit =
    w.resultType === 'weight_reps'
      ? w.result.reps == null
        ? ' · вес'
        : ' · ×' + w.result.reps
      : w.resultType === 'max_reps'
        ? ' · повторы'
        : '';
  return (w.scaling === 'rx' ? 'Rx' : 'Scaled') + ' · ' + format + unit;
}

export function scoreText(w: Attempt) {
  return formatResult(w.result, w.resultType);
}

// Positive means better. Compare whole rounds first, even for long rounds.
export function compare(a: Attempt, b: Attempt) {
  const x = a.result,
    y = b.result;
  switch (a.resultType) {
    case 'time':
      return y.timeSeconds! - x.timeSeconds!;
    case 'rounds_reps':
      return x.rounds! - y.rounds! || (x.reps ?? 0) - (y.reps ?? 0);
    case 'max_reps':
      return x.reps! - y.reps!;
    case 'weight_reps':
      return x.weightKg! - y.weightKg!;
    case 'emom_minutes':
      return x.emomMinutes! - y.emomMinutes!;
  }
}

export function chronological(a: Workout, b: Workout) {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

export function bestOf(list: Workout[]) {
  return list.reduce<Workout | undefined>((best, w) => (!best || compare(w, best) > 0 ? w : best), undefined);
}

export function annualBests(list: Workout[]) {
  const years = new Map<number, Workout>();
  for (const w of list) {
    const year = Number(w.date.slice(0, 4));
    const prior = years.get(year);
    if (!prior || compare(w, prior) > 0) years.set(year, w);
  }
  return years;
}

export function seriesFor(attempts: Workout[]) {
  const groups = new Map<string, Workout[]>();
  for (const w of attempts) {
    if (w.deleted || scoreText(w) === '—') continue;
    const key = variant(w);
    const list = groups.get(key) ?? [];
    list.push(w);
    groups.set(key, list);
  }
  for (const list of groups.values()) list.sort(chronological);
  return [...groups.values()].sort((a, b) => chronological(b[b.length - 1], a[a.length - 1]));
}

export function daysSince(date: string, today: string) {
  return Math.round((Date.parse(today) - Date.parse(date)) / 86400000);
}

export function recency(days: number) {
  return days < 0 ? 'Будущая дата' : days === 0 ? 'Сегодня' : days === 1 ? 'Вчера' : days + ' дн. назад';
}

export function plot(list: Workout[]) {
  // AMRAP uses ordered distinct scores. Distance is a rank, never invented reps.
  const ranks = new Map<string, number>();
  if (list[0]?.resultType === 'rounds_reps') {
    for (const w of [...list].sort(compare)) {
      const key = scoreText(w);
      if (!ranks.has(key)) ranks.set(key, ranks.size);
    }
  }
  return list.map((w) => ({
    date: w.date,
    label: scoreText(w),
    value:
      w.resultType === 'rounds_reps'
        ? ranks.get(scoreText(w))
        : w.resultType === 'time'
          ? -w.result.timeSeconds!
          : w.resultType === 'weight_reps'
            ? w.result.weightKg
            : w.resultType === 'max_reps'
              ? w.result.reps
              : w.result.emomMinutes,
  }));
}

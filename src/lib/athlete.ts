import type { Attendance, Workout } from '../types';
import { isCountable } from './membership';
import { performed, volume } from './strength';

export function athleteYear(workouts: Workout[], attendances: Attendance[], year: number, through: string) {
  const until = String(year) + through;
  const includes = (row: { date: string; deleted: boolean }) =>
    !row.deleted && row.date.startsWith(year + '-') && row.date <= until;
  const blocks = workouts.filter(includes);
  const visits = [
    ...blocks.filter((w) => !w.parentWorkoutId && isCountable(w)),
    ...attendances.filter(includes),
  ];
  const months = Array<number>(12).fill(0);
  for (const v of visits) months[Number(v.date.slice(5, 7)) - 1]++;
  const ratings = blocks.flatMap((w) => (w.rpe == null ? [] : [w.rpe]));
  const sets = blocks.flatMap(performed);
  const tracks = { strength: 0, metcon: 0, gymnastics: 0, custom: 0 };
  for (const w of blocks) {
    const track = w.format === 'Strength' ? 'strength' : w.track;
    if (Object.hasOwn(tracks, track)) tracks[track]++;
    else tracks.custom++;
  }
  return {
    months,
    visits: visits.length,
    days: new Set(visits.map((v) => v.date)).size,
    blocks: blocks.length,
    tracks,
    records: blocks.filter((w) => w.isPR && w.prDeltaLabel?.startsWith('Рекорд') && !w.durationOnly).length,
    ratings: ratings.length,
    rpe: ratings.length ? ratings.reduce((sum, n) => sum + n, 0) / ratings.length : null,
    volume: sets.length ? volume(sets) : null,
  };
}

import { movementSeed } from '../db/seed';
import type { Wod, WorkoutMovement, WodFormat } from '../types';

// Group, required kit, default reps or metres, easier alternative, benchmark filter.
const specs: Record<string, [string, string, number, string, string?]> = {
  'air-squat': ['Ноги', '', 12, '', 'Приседания'],
  'push-up': ['Жим', '', 8, 'knee-push', 'Отжимания'],
  'knee-push': ['Жим', '', 8, ''],
  'sit-up': ['Кор', '', 10, '', 'Ситапы'],
  run: ['Кардио', '', 200, 'march', 'Бег'],
  march: ['Кардио', '', 30, ''],
  burpee: ['Кардио', '', 6, 'march'],
  'pull-up': ['Тяга', 'Турник', 5, 'ring-row', 'Подтягивания'],
  'ring-row': ['Тяга', 'Кольца', 8, ''],
  'wall-ball': ['Ноги', 'Медбол', 10, 'air-squat', 'Броски мяча'],
  deadlift: ['Тяга', 'Штанга', 6, 'bridge', 'Становая тяга'],
  bridge: ['Ноги', '', 10, ''],
  'clean-jerk': ['Мощность', 'Штанга', 3, 'clean', 'Взятие на грудь'],
  clean: ['Мощность', 'Штанга', 5, 'air-squat', 'Взятие на грудь'],
  'squat-clean': ['Мощность', 'Штанга', 5, 'air-squat', 'Взятие на грудь'],
  snatch: ['Мощность', 'Штанга', 4, 'overhead-squat', 'Рывок'],
  'power-snatch': ['Мощность', 'Штанга', 4, 'overhead-squat', 'Рывок'],
  'hang-power-clean': ['Мощность', 'Штанга', 5, 'deadlift', 'Взятие на грудь'],
  'push-jerk': ['Жим', 'Штанга', 5, 'overhead-press', 'Толчок'],
  thruster: ['Мощность', 'Штанга', 6, 'air-squat', 'Трастеры'],
  'back-squat': ['Ноги', 'Штанга', 6, 'air-squat', 'Приседания'],
  'front-squat': ['Ноги', 'Штанга', 6, 'air-squat', 'Приседания'],
  'overhead-squat': ['Ноги', 'Штанга', 5, 'air-squat', 'Приседания'],
  'bench-press': ['Жим', 'Штанга', 6, 'push-up', 'Жим лёжа'],
  'overhead-press': ['Жим', 'Штанга', 6, 'push-up'],
  'kettlebell-swing': ['Мощность', 'Гиря', 10, 'bridge', 'Махи гирей'],
  'box-jump': ['Ноги', 'Тумба', 8, 'step', 'Прыжки на тумбу'],
  step: ['Ноги', 'Тумба', 8, 'air-squat'],
  'handstand-push-up': ['Жим', '', 4, 'push-up', 'Отжимания в стойке'],
  'ring-dip': ['Жим', 'Кольца', 5, 'push-up', 'Отжимания на кольцах'],
  'muscle-up': ['Тяга', 'Кольца', 2, 'pull-up', 'Выходы силой'],
  'double-under': ['Кардио', 'Скакалка', 24, 'single', 'Двойные прыжки'],
  single: ['Кардио', 'Скакалка', 30, 'march'],
  pistol: ['Ноги', '', 6, 'air-squat', 'Приседания'],
  row: ['Кардио', 'Гребной тренажёр', 150, 'run', 'Гребля'],
  'toes-to-bar': ['Кор', 'Турник', 6, 'sit-up'],
  'rope-climb': ['Тяга', 'Канат', 1, 'ring-row'],
  extension: ['Кор', 'GHD', 10, 'bridge', 'Гиперэкстензии'],
};
const extra: Record<string, string[]> = {
  single: ['Одинарные прыжки', 'Single-under'],
  march: ['Шаги на месте', 'March'],
  bridge: ['Ягодичный мост', 'Glute bridge'],
  step: ['Зашагивание', 'Step-up'],
  'ring-row': ['Тяга на кольцах', 'Ring row'],
  'knee-push': ['Отжимание с колен', 'Knee push-up'],
  extension: ['Гиперэкстензия', 'Back extension'],
  'squat-clean': ['Взятие в сед', 'Squat clean'],
};
export const catalog = Object.entries(specs).map(([id, [group, kit, amount, alternative, tag]]) => {
  const seed = movementSeed.find((m) => m.id === 'mv-' + id);
  return {
    id,
    group,
    kit,
    amount,
    alternative,
    tag,
    nameRu: seed?.nameRu ?? extra[id][0],
    nameEn: seed?.nameEn ?? extra[id][1],
    unit: id === 'run' || id === 'row' ? ('m' as const) : ('reps' as const),
  };
});
export const exercise = (id: string) => catalog.find((m) => m.id === id)!;
export const equipment = [...new Set(catalog.map((m) => m.kit).filter(Boolean))];
export type Line = { id: string; amount: number };
export type Generated = { name: string; format: WodFormat; notes: string; movements: WorkoutMovement[] };
// Ordered stations. A zero amount means max reps.
const plans: Record<string, [string, string, number?]> = {
  fran: ['21-15-9', 'thruster:21 pull-up:21'],
  cindy: ['AMRAP', 'pull-up:5 push-up:10 air-squat:15', 20],
  grace: ['На время', 'clean-jerk:30'],
  diane: ['21-15-9', 'deadlift:21 handstand-push-up:21'],
  helen: ['3 раунда', 'run:400 kettlebell-swing:21 pull-up:12'],
  isabel: ['На время', 'snatch:30'],
  karen: ['На время', 'wall-ball:150'],
  annie: ['50-40-30-20-10', 'double-under:50 sit-up:50'],
  elizabeth: ['21-15-9', 'clean:21 ring-dip:21'],
  jackie: ['На время', 'row:1000 thruster:50 pull-up:30'],
  nancy: ['5 раундов', 'run:400 overhead-squat:15'],
  angie: ['На время', 'pull-up:100 push-up:100 sit-up:100 air-squat:100'],
  barbara: ['5 раундов · отдых 3 мин', 'pull-up:20 push-up:30 sit-up:40 air-squat:50'],
  chelsea: ['EMOM', 'pull-up:5 push-up:10 air-squat:15', 30],
  kelly: ['5 раундов', 'run:400 box-jump:30 wall-ball:30'],
  linda: ['10-9-8-7-6-5-4-3-2-1', 'deadlift:10 bench-press:10 clean:10'],
  mary: ['AMRAP', 'handstand-push-up:5 pistol:10 pull-up:15', 20],
  nicole: ['AMRAP', 'run:400 pull-up:0', 20],
  murph: ['На время · без жилета', 'run:1600 pull-up:100 push-up:200 air-squat:300 run:1600'],
  dt: ['5 раундов', 'deadlift:12 hang-power-clean:9 push-jerk:6'],
  jt: ['21-15-9', 'handstand-push-up:21 ring-dip:21 push-up:21'],
  randy: ['На время', 'power-snatch:75'],
  michael: ['3 раунда', 'run:800 extension:50 sit-up:50'],
  josh: ['На время', 'overhead-squat:21 pull-up:42 overhead-squat:15 pull-up:30 overhead-squat:9 pull-up:18'],
  nate: ['AMRAP', 'muscle-up:2 handstand-push-up:4 kettlebell-swing:8', 20],
  badger: ['3 раунда', 'squat-clean:30 pull-up:30 run:800'],
  daniel: ['На время', 'pull-up:50 run:400 thruster:21 run:800 thruster:21 run:400 pull-up:50'],
};
export function prescription(wod: Pick<Wod, 'id'>) {
  const key = wod.id.replace(/^(girl|hero)-/, '');
  if (key === wod.id || !Object.hasOwn(plans, key)) return;
  const [label, raw, minutes] = plans[key];
  const lines = raw.split(' ').map((pair) => {
    const [id, n] = pair.split(':');
    return { id, amount: Number(n) };
  });
  return {
    label,
    lines,
    minutes,
    kit: [...lines.map((l) => exercise(l.id).kit), ...(key === 'murph' ? ['Жилет'] : [])],
    tags: lines.flatMap((l) => [exercise(l.id).tag, ...(l.id === 'clean-jerk' ? ['Толчок'] : [])]),
  };
}

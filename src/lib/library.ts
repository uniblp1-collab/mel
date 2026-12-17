import { prescription } from './catalog';
import type { Wod } from '../types';

const barbell =
  /thruster|clean|jerk|deadlift|snatch|bench press|overhead squat|\bohs\b|штанг|трастер|становая тяга|рывок|толчок/i;
const pull = /pull[- ]?up|подтягив/i;
const rings = /ring dip|кольц/i;
export const gear = {
  Канат: /rope climb|канат/i,
  GHD: /back extensions?|ghd/i,
  Штанга: barbell,
  Турник: pull,
  Кольца: rings,
  Гиря: /kettlebell|гир[яеию]/i,
  'Гребной тренажёр': /гребл|rowing|\brow\b/i,
  Медбол: /wall ball|медбол/i,
  Тумба: /box jump|тумб/i,
  Скакалка: /double[- ]under|скакалк/i,
  Жилет: /жилет|vest/i,
};
export const moves = {
  Бег: /бег|\brun/i,
  Подтягивания: pull,
  Отжимания: /(?<!handstand )push[- ]?up|отжимани(?![яей] в стойке)/i,
  'Отжимания в стойке': /handstand push|hspu|отжимани[яей] в стойке/i,
  Приседания: /squat|pistol|присед|\bohs\b/i,
  Трастеры: /thruster|трастер/i,
  'Становая тяга': /deadlift|становая тяга/i,
  'Взятие на грудь': /clean|взяти[ея] на грудь/i,
  Рывок: /snatch|рывок/i,
  Толчок: /jerk|толчок/i,
  'Жим лёжа': /bench press|жим л[её]жа/i,
  'Махи гирей': /kettlebell swing|мах[и ]+гир/i,
  Гребля: gear['Гребной тренажёр'],
  Ситапы: /sit[- ]?up|ситап/i,
  'Выходы силой': /muscle[- ]?up|выход силой/i,
  'Отжимания на кольцах': /ring dip|отжимания на кольцах/i,
  'Двойные прыжки': /double[- ]under|двойные прыжки/i,
  'Прыжки на тумбу': gear.Тумба,
  'Броски мяча': gear.Медбол,
  Гиперэкстензии: /back extension|гиперэкстенз/i,
};
function contains(tags: Record<string, RegExp>, key: string | null, text: string) {
  return !!key && Object.hasOwn(tags, key) && tags[key].test(text);
}
export function fits(wod: Wod, params: URLSearchParams) {
  const format = params.get('format'),
    limit = Number(params.get('minutes'));
  const text = wod.description;
  if (format && wod.format !== format) return false;
  const plan = prescription(wod);
  if (plan) {
    const has = (key: string, values: (string | undefined)[]) =>
      !!params.get(key) && values.includes(params.get(key)!);
    return (
      (!limit || (!!plan.minutes && plan.minutes <= limit)) &&
      (!params.get('gear') || has('gear', plan.kit)) &&
      (!params.get('move') || has('move', plan.tags)) &&
      !has('without', plan.kit) &&
      !has('exclude', plan.tags)
    );
  }
  if (limit) {
    const duration = text.match(/^\s*(?:amrap|emom)\s+(\d+)\s*(?:мин|min)/i);
    if (!duration || Number(duration[1]) > limit || !Number(duration[1])) return false;
  }
  return (
    (!params.get('gear') || contains(gear, params.get('gear'), text)) &&
    (!params.get('move') || contains(moves, params.get('move'), text)) &&
    !contains(moves, params.get('exclude'), text) &&
    !contains(gear, params.get('without'), text)
  );
}

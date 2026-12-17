import type { WorkoutMovement } from '../types';
import type { ExportPayload } from './exportImport';
import { scoreText } from './benchmarks';

type Entry = { id: string; title: string; values: Record<string, string> };
type Change = { title: string; fields: string[] };
const display = (value: unknown) => (value == null || value === '' ? '—' : String(value));
function entry(id: string, title: string, values: Record<string, unknown>): Entry {
  return { id, title, values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, display(v)])) };
}
const date = (v: string) => v.slice(0, 10).split('-').reverse().join('.');
const money = (n: number | null, currency: string | null) =>
  n == null ? '—' : n + ' ' + (currency === 'RUB' ? '₽' : (currency ?? ''));
const types = {
  limited: 'По занятиям',
  unlimited: 'Безлимитный',
  event: 'Событие',
  custom: 'Своё',
  payment: 'Платёж',
};
const composition = (items?: WorkoutMovement[]) =>
  items
    ?.map((m) =>
      [m.nameRu, m.amount ?? m.reps, m.unit, m.weightKg == null ? '' : m.weightKg + ' кг'].join(' ').trim(),
    )
    .join(', ');
function groups(p: ExportPayload) {
  const s = p.settings;
  const names = new Map(p.wods.map((w) => [w.id, w.name]));
  const moves = new Map(p.movements.map((m) => [m.id, m.nameRu]));
  const active = <T extends { deleted: boolean }>(rows: T[] = []) => rows.filter((r) => !r.deleted);
  return {
    'Замеры веса': active(p.bodyWeights).map((w) =>
      entry(w.id, date(w.date), { Вес: w.weightKg + ' кг', Дата: date(w.date) }),
    ),
    Абонементы: active(p.memberships).map((m) =>
      entry(m.id, date(m.startDate), {
        Начало: date(m.startDate),
        Окончание: date(m.expiryDate),
        Тип: types[m.type],
        Занятий: m.totalSessions,
        Цена: money(m.price, m.currency),
        Зал: m.linkedGymId,
      }),
    ),
    Напоминания: active(p.reminders).map((r) =>
      entry(r.id, date(r.date), {
        Название: r.title,
        Дата: date(r.date),
        Тип: types[r.type],
        Сумма: money(r.amount, r.currency),
        'Дней до события': r.notifyDaysBefore,
        Повтор: r.recurrence,
        Заметка: r.notes,
        Зал: r.linkedGymId,
      }),
    ),
    'Силовые максимумы': active(p.oneRepMaxes).map((r) =>
      entry(r.id, date(r.date), {
        Упражнение: moves.get(r.movementId) ?? r.movementId,
        Вес: r.weightKg + ' кг',
        Дата: date(r.date),
        Значение: r.estimated ? 'Расчётное' : 'Фактическое',
      }),
    ),
    'Посещения без WOD': active(p.attendances).map((r) =>
      entry(r.id, date(r.date), { Дата: date(r.date), Заметка: r.note, Абонемент: r.membershipId }),
    ),
    'Блоки тренировок': active(p.workouts).map((w) =>
      entry(w.id, date(w.date), {
        Комплекс: w.customName || names.get(w.wodId ?? '') || w.format,
        Дата: date(w.date),
        Формат: w.format,
        Вариант: w.scaling,
        Результат: scoreText(w),
        Заметка: w.notes,
        RPE: w.rpe,
        Подходы: w.sets?.map((x) => x.weightKg + ' кг × ' + x.reps).join(', '),
        Движения: composition(w.movements),
        Зачёт: w.countsAsTraining === false ? 'Нет' : 'Да',
        Абонемент: w.membershipId,
        Занятие: w.sessionName,
        Порядок: w.blockOrder,
      }),
    ),
    Шаблоны: (s?.sessionTemplates ?? []).map((t) =>
      entry(t.id, t.name, {
        Название: t.name,
        Зачёт: t.count ? 'Да' : 'Нет',
        Блоки: t.blocks
          .map((b) => [b.name, b.format, b.scaling, b.setCount, composition(b.movements)].join(' '))
          .join(' / '),
      }),
    ),
    Последовательности: (s?.sequences ?? []).map((p, i) =>
      entry(String(i), p.name, {
        Название: p.name,
        Этапы: p.stages
          .map((t) =>
            [
              t.name,
              t.kind,
              t.rounds + ' × ' + t.seconds + ' с',
              'отдых ' + t.rest + ' с',
              t.scaled ? 'Scaled' : '',
            ].join(' '),
          )
          .join(' / '),
      }),
    ),
    Навыки: (s?.athleteSkills ?? []).map((r) =>
      entry(r.id, date(r.date), {
        Навык: r.name,
        Статус: r.status === 'mastered' ? 'Освоен' : 'В процессе',
        Дата: date(r.date),
      }),
    ),
    Самочувствие: (s?.checkIns ?? []).map((r) =>
      entry(r.date, date(r.date), {
        'Сон, ч': r.sleep,
        Усталость: r.fatigue,
        Восстановление: r.recovery,
        Заметка: r.note,
      }),
    ),
    'Замеры таймера': (s?.timerHistory ?? []).map((r) =>
      entry(r.id, date(r.date), {
        Режим: r.mode,
        'Время, с': r.seconds,
        'План, с': r.plannedSeconds,
        Дата: r.date,
        Раунды: r.rounds,
        Интервал: r.intervalSeconds,
        Работа: r.workSeconds,
        Отдых: r.restSeconds,
      }),
    ),
    Комплексы: active(p.wods).map((w) =>
      entry(w.id, w.name, {
        Название: w.name,
        Описание: w.description,
        Формат: w.format,
        Группа: w.category,
        'Мужской Rx': w.rxWeightMaleKg,
        'Женский Rx': w.rxWeightFemaleKg,
        Избранное: w.isFavorite ? 'Да' : 'Нет',
        Результат: w.resultType,
      }),
    ),
    Движения: p.movements.map((m) =>
      entry(m.id, m.nameRu, { Название: m.nameRu, 'Английское название': m.nameEn, Категория: m.category }),
    ),
    Уровень: p.levelConfig
      ? [
          entry('main', 'Уровень', {
            'Стартовый счёт': p.levelConfig.baselineCount,
            Ступени: p.levelConfig.ladder.map((l) => l.icon + ' ' + l.name + ' ' + l.threshold).join(', '),
          }),
        ]
      : [],
  };
}

function compare(a: Entry[], b: Entry[]) {
  const here = new Map(a.map((r) => [r.id, r]));
  const there = new Map(b.map((r) => [r.id, r]));
  const changes: Change[] = [];
  let added = 0,
    removed = 0;
  for (const id of new Set([...here.keys(), ...there.keys()])) {
    const x = here.get(id),
      y = there.get(id);
    if (!x || !y) {
      const item = x ?? y!;
      if (x) removed++;
      else added++;
      changes.push({
        title: item.title,
        fields: [
          x ? 'Только на телефоне' : 'Только в облаке',
          ...Object.entries(item.values)
            .filter(([, v]) => v !== '—' && v !== item.title)
            .map(([k, v]) => k + ' · ' + v),
        ],
      });
      continue;
    }
    const fields = Object.keys(x.values)
      .filter((k) => x.values[k] !== y.values[k])
      .map((k) => k + ' · ' + x.values[k] + ' → ' + y.values[k]);
    if (fields.length) changes.push({ title: x.title, fields });
  }
  return { changes, here: removed, there: added, changed: changes.length - removed - added };
}

export function differences(local: ExportPayload, cloud: ExportPayload) {
  const a = groups(local),
    b = groups(cloud);
  const categories = (Object.keys(a) as (keyof typeof a)[]).map((label) => ({
    label,
    ...compare(a[label], b[label]),
  }));
  const blocks = categories.find((c) => c.label === 'Блоки тренировок')!;
  const changed = categories.filter((c) => c.changes.length);
  const settings = JSON.stringify(local.settings) !== JSON.stringify(cloud.settings);
  const labels: string[] = changed.map((c) => c.label);
  if (settings) labels.push('Настройки');
  return {
    here: blocks.here,
    there: blocks.there,
    changed: blocks.changed,
    settings,
    categories: changed,
    labels,
  };
}

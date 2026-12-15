import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft, IconChevronRight } from '../components/Icons';

function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
}

export function StatsScreen() {
  const data = useLiveQuery(async () => db.transaction('r', [db.workouts, db.wods], async () => ({workouts: await db.workouts.filter(w => !w.deleted).toArray(), wods: await db.wods.filter(w => !w.deleted).toArray()})), []);
  const workouts = data?.workouts;
  const wods = data?.wods;
  const wodMap = useMemo(() => new Map((wods ?? []).map((w) => [w.id, w])), [wods]);

  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });

  const monthWorkouts = useMemo(() => {
    return (workouts ?? []).filter((w) => {
      const d = new Date(w.date + 'T00:00:00');
      return d.getFullYear() === cursor.year && d.getMonth() === cursor.month;
    });
  }, [workouts, cursor]);

  const summary = useMemo(() => {
    if (monthWorkouts.length === 0) return null;
    const prCount = monthWorkouts.filter((w) => w.isPR).length;
    const rxCount = monthWorkouts.filter((w) => w.scaling === 'rx').length;
    const freq = new Map<string, number>();
    for (const w of monthWorkouts) {
      const name = w.wodId ? (wodMap.get(w.wodId)?.name ?? 'Комплекс') : (w.customName ?? 'Свой комплекс');
      freq.set(name, (freq.get(name) ?? 0) + 1);
    }
    let topName = '';
    let topCount = 0;
    for (const [name, count] of freq) {
      if (count > topCount) {
        topCount = count;
        topName = name;
      }
    }
    return {
      total: monthWorkouts.length,
      prCount,
      rxPercent: Math.round((rxCount / monthWorkouts.length) * 100),
      topName,
      topCount,
    };
  }, [monthWorkouts, wodMap]);

  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const firstDow = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7;
  const activeDays = useMemo(() => {
    const set = new Set<number>();
    for (const w of monthWorkouts) set.add(new Date(w.date + 'T00:00:00').getDate());
    return set;
  }, [monthWorkouts]);

  if (!data) return <div role="status" className="px-4 py-10 text-center text-muted">Загрузка аналитики…</div>;

  return (
    <div className="px-4 pb-8 pt-2">
      <div className="mb-4 flex items-center justify-between">
        <button aria-label="Предыдущий месяц"
          onClick={() => setCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))}
          className="p-1.5 text-muted"
        >
          <IconChevronLeft size={20} />
        </button>
        <h2 className="text-[15px] font-bold capitalize text-chalk">{monthLabel(cursor.year, cursor.month)}</h2>
        <button aria-label="Следующий месяц"
          onClick={() => setCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))}
          className="p-1.5 text-muted"
        >
          <IconChevronRight size={20} />
        </button>
      </div>

      {!summary ? (
        <EmptyState title="За этот месяц пока пусто" description="Записывайте тренировки, чтобы видеть сводку и прогресс." />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Тренировок" value={String(summary.total)} />
          <StatTile label="Рекордов" value={String(summary.prCount)} accent />
          <StatTile label="Rx" value={`${summary.rxPercent}%`} />
          <StatTile label="Чаще всего" value={summary.topName} small />
        </div>
      )}

      <h3 className="mb-2 mt-8 text-[13px] font-semibold uppercase tracking-wide text-muted">Посещаемость</h3>
      <div className="grid grid-cols-7 gap-1.5">
        {['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'].map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold text-muted">
            {d}
          </div>
        ))}
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
          <div
            key={day}
            className={`aspect-square rounded-md text-center text-[11px] leading-[2.4] ${
              activeDays.has(day) ? 'bg-accent font-bold text-board' : 'bg-surface text-muted'
            }`}
          >
            {day}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatTile({ label, value, accent, small }: { label: string; value: string; accent?: boolean; small?: boolean }) {
  return (
    <div className="rounded-xl bg-surface px-4 py-3.5">
      <p className="text-[11px] font-semibold uppercase text-muted">{label}</p>
      <p className={`tabular mt-1 truncate font-bold ${small ? 'text-[15px]' : 'text-[22px]'} ${accent ? 'text-accent' : 'text-chalk'}`}>
        {value}
      </p>
    </div>
  );
}

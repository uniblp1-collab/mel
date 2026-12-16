import { useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { todayISO } from '../lib/format';
import { TrainingDay } from './TrainingDay';
import { benchmark, nameOf, type Day } from '../lib/analytics';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft, IconChevronRight } from '../components/Icons';

function monthId(year: number, month: number) {
  return String(year).padStart(4, '0') + '-' + String(month + 1).padStart(2, '0');
}
export function StatsScreen() {
  const data = useLiveQuery(
    async () =>
      db.transaction('r', [db.workouts, db.wods, db.attendances], async () => ({
        workouts: await db.workouts.filter((w) => !w.deleted).toArray(),
        wods: await db.wods.filter((w) => !w.deleted).toArray(),
        visits: await db.attendances.filter((v) => !v.deleted).toArray(),
      })),
    [],
  );
  const wodMap = useMemo(() => new Map((data?.wods ?? []).map((w) => [w.id, w])), [data]);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const today = todayISO();
  const current = today.slice(0, 7);
  const raw = params.get('month') ?? '';
  const month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(raw) ? raw : current;
  const year = Number(month.slice(0, 4)),
    index = Number(month.slice(5)) - 1;
  const date = params.get('day') ?? '';
  const start = new Date(year, index, 1);
  function showMonth(y: number, m: number) {
    const next = new Date(y, m, 1);
    setParams({ month: monthId(next.getFullYear(), next.getMonth()) }, { replace: true });
  }
  const monthWorkouts = useMemo(
    () => data?.workouts.filter((w) => w.date.startsWith(month + '-')) ?? [],
    [data, month],
  );
  const summary = useMemo(() => {
    if (monthWorkouts.length === 0) return null;
    const prCount = monthWorkouts.filter((w) => w.isPR).length;
    const rxCount = monthWorkouts.filter((w) => w.scaling === 'rx').length;
    const freq = new Map<string, number>();
    for (const w of monthWorkouts) {
      const name = nameOf(w, wodMap);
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
      total: new Set(monthWorkouts.map(w=>w.parentWorkoutId??w.id)).size,
      prCount,
      rxPercent: Math.round((rxCount / monthWorkouts.length) * 100),
      topName,
      topCount,
    };
  }, [monthWorkouts, wodMap]);

  if (!data)
    return (
      <div role="status" className="px-4 py-10 text-center text-muted">
        Загрузка аналитики…
      </div>
    );
  const daysInMonth = new Date(year, index + 1, 0).getDate();
  const firstDow = (start.getDay() + 6) % 7;
  const days = new Map<string, Day>();
  const years = new Set([year, year - 1, Number(current.slice(0, 4)), Number(current.slice(0, 4)) - 1]);
  function getDay(key: string) {
    const value = days.get(key) ?? { entries: [], visits: [] };
    days.set(key, value);
    return value;
  }
  for (const w of data.workouts) years.add(Number(w.date.slice(0, 4)));
  for (const w of monthWorkouts) getDay(w.date).entries.push(w);
  for (const v of data.visits) {
    years.add(Number(v.date.slice(0, 4)));
    if (v.date.startsWith(month + '-')) getDay(v.date).visits.push(v);
  }
  const selected = days.get(date);
  const label = start.toLocaleDateString('ru-RU', { month: 'long' });
  return (
    <div className="px-4 pb-8 pt-2">
      <button className="mb-3 flex min-h-12 w-full items-center justify-between rounded-xl bg-surface px-4 text-left text-sm font-bold" onClick={()=>navigate('/athlete?year='+year)}>
        Профиль атлета <span className="text-xs text-accent">Итоги года →</span>
      </button>
      <button className="mb-3 flex min-h-12 w-full items-center justify-between rounded-xl bg-surface px-4 text-left text-sm font-bold" onClick={()=>navigate('/strength')}>
        Силовой прогресс <span className="text-xs text-accent">Вес и тоннаж →</span>
      </button>
      <button className="mb-3 flex min-h-12 w-full items-center justify-between rounded-xl bg-accent/10 px-4 text-sm font-bold text-accent" onClick={() => navigate('/benchmarks?year=' + year)}>
        Бенчмарки <span className="text-xs">Сравнить по годам →</span>
      </button>
      <div className="mb-3 flex items-center justify-between">
        <button
          aria-label="Предыдущий месяц"
          onClick={() => showMonth(year, index - 1)}
          className="grid size-11 place-items-center text-muted"
        >
          <IconChevronLeft size={20} />
        </button>
        <div className="flex items-center gap-2">
          <h2 className="text-lg capitalize">{label}</h2>
          <select
            aria-label="Год"
            className="min-h-11 rounded-xl bg-surface px-2 font-bold"
            value={year}
            onChange={(e) => showMonth(Number(e.target.value), index)}
          >
            {[...years]
              .sort((a, b) => b - a)
              .map((y) => (
                <option key={y}>{y}</option>
              ))}
          </select>
        </div>
        <button
          aria-label="Следующий месяц"
          onClick={() => showMonth(year, index + 1)}
          className="grid size-11 place-items-center text-muted"
        >
          <IconChevronRight size={20} />
        </button>
      </div>
      {!summary ? (
        days.size ? (
          <p className="rounded-xl bg-surface p-4 text-sm">В этом месяце только посещения без WOD.</p>
        ) : (
          <EmptyState
            title="За этот месяц пока пусто"
            description="Записывайте тренировки, чтобы видеть сводку и прогресс."
          />
        )
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <StatTile label="Тренировок" value={String(summary.total)} />
          <StatTile label="Рекордов" value={String(summary.prCount)} accent />
          <StatTile label="Rx" value={`${summary.rxPercent}%`} />
          <StatTile label="Чаще всего" value={summary.topName} small />
        </div>
      )}

      <div className="mb-2 mt-4 flex min-h-11 items-center justify-between">
        <h3 className="font-bold">Календарь тренировок</h3>
        {current !== month && (
          <button className="text-sm font-bold text-accent" onClick={() => setParams({}, { replace: true })}>
            Сегодня
          </button>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'].map((d) => (
          <div key={d} className="text-center text-[10px] font-semibold text-muted">
            {d}
          </div>
        ))}
        {Array.from({ length: firstDow }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const number = i + 1,
            key = month + '-' + String(number).padStart(2, '0');
          const day = days.get(key);
          const base =
            'relative flex h-[52px] min-w-0 flex-col items-center justify-center rounded-lg text-[13px] tabular ' +
            (key === today ? 'ring-2 ring-inset ring-[#91b300] ' : '');
          if (!day)
            return (
              <div key={key} className={base + 'bg-surface text-muted'}>
                {number}
              </div>
            );
          const first = day.entries.find((w) => benchmark(w, wodMap)) ?? day.entries[0];
          const extra = day.entries.length + day.visits.length - 1;
          const names = day.entries
            .map((w) => nameOf(w, wodMap))
            .concat(day.visits.map(() => 'Посещение без WOD'));
          const title = first ? nameOf(first, wodMap) : 'Зал';
          return (
            <button
              key={key}
              aria-haspopup="dialog"
              aria-label={
                new Date(key + 'T12:00:00').toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }) +
                ', ' +
                names.join(', ')
              }
              onClick={() => setParams({ month, day: key }, { state: { fromMonth: true } })}
              className={
                base +
                'font-bold ' +
                (first && benchmark(first, wodMap) ? 'bg-accent text-board' : 'bg-surface-2 text-chalk')
              }
            >
              <span className="flex items-baseline gap-0.5">
                {number}
                {extra > 0 && <small className="text-[9px]">+{extra}</small>}
              </span>
              <span className="w-full truncate px-0.5 text-[10px]">{title}</span>
            </button>
          );
        })}
      </div>
      {days.size > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm bg-accent" />
            Бенчмарк
          </span>
          <span>Нажмите день для деталей</span>
        </div>
      )}
      {selected && (
        <TrainingDay
          date={date}
          day={selected}
          wods={wodMap}
          workouts={data.workouts}
          close={() => (location.state?.fromMonth ? navigate(-1) : setParams({ month }, { replace: true }))}
        />
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
  small,
}: {
  label: string;
  value: string;
  accent?: boolean;
  small?: boolean;
}) {
  return (
    <div className="rounded-xl bg-surface px-4 py-3.5">
      <p className="text-[11px] font-semibold uppercase text-muted">{label}</p>
      <p
        className={`tabular mt-1 truncate font-bold ${small ? 'text-[15px]' : 'text-[22px]'} ${accent ? 'text-accent' : 'text-chalk'}`}
      >
        {value}
      </p>
    </div>
  );
}

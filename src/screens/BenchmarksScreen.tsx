import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { IconChevronLeft, IconChevronRight } from '../components/Icons';
import { useWods, useWorkouts } from '../lib/hooks';
import { todayISO } from '../lib/format';
import { comparison } from '../lib/analytics';
import {
  annualBests,
  daysSince,
  recency,
  scoreText,
  seriesFor,
  variant,
  variantLabel,
} from '../lib/benchmarks';
import type { Workout } from '../types';

const categories = { girls: 'Girls', hero: 'Hero', open: 'Open', custom: 'Свои' };
const field = 'rounded-xl bg-surface min-h-11 px-2 min-w-0 text-sm font-semibold';

export function BenchmarksScreen() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const today = todayISO();
  const wods = useWods();
  const workouts = useWorkouts();
  const category = params.get('category') ?? '';
  const filter = params.get('filter') ?? '';
  const query = params.get('q') ?? '';
  const years = new Set([Number(today.slice(0, 4)), Number(today.slice(0, 4)) - 1]);
  for (const w of workouts) if (w.wodId) years.add(Number(w.date.slice(0, 4)));
  const year = years.has(Number(params.get('year'))) ? Number(params.get('year')) : Number(today.slice(0, 4));
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const catalog = useMemo(() => {
    const entries = new Map<string, Workout[]>();
    for (const w of workouts) {
      if (!w.wodId) continue;
      const group = entries.get(w.wodId) ?? [];
      group.push(w);
      entries.set(w.wodId, group);
    }
    return wods.map((wod) => {
      const groups = seriesFor(entries.get(wod.id) ?? []);
      const last = groups[0]?.at(-1);
      return { wod, groups, age: last ? daysSince(last.date, today) : null };
    });
  }, [wods, workouts, today]);
  const rows = catalog
    .filter(
      ({ wod, age, groups }) =>
        (filter !== 'no-rx' || !groups.some((g) => g[0].scaling === 'rx')) &&
        (!category || wod.category === category) &&
        wod.name.toLowerCase().includes(query.trim().toLowerCase()) &&
        (filter === 'done'
          ? age !== null
          : filter === 'due'
            ? age !== null && age >= 90
            : filter === 'new'
              ? age === null
              : true),
    )
    .sort((a, b) =>
      a.age === null && b.age !== null
        ? 1
        : b.age === null && a.age !== null
          ? -1
          : (filter === 'due' ? -1 : 1) * ((a.age ?? 0) - (b.age ?? 0)) ||
            a.wod.name.localeCompare(b.wod.name, 'ru'),
    );
  return (
    <main className="mx-auto max-w-lg px-4 pb-10 pt-[calc(env(safe-area-inset-top)+12px)]">
      <button
        className="screen-back flex items-center gap-1 text-sm font-semibold text-muted"
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/stats'))}
      >
        <IconChevronLeft size={16} />
        Назад
      </button>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl">Бенчмарки</h1>
        <select
          aria-label="Год сравнения"
          className={field}
          value={year}
          onChange={(e) => update('year', e.target.value)}
        >
          {[...years]
            .sort((a, b) => b - a)
            .map((y) => (
              <option key={y}>{y}</option>
            ))}
        </select>
      </div>
      <p className="mt-1 text-sm text-muted">
        Лучшие результаты за {year - 1} и {year} годы
      </p>
      <input
        type="search"
        aria-label="Найти комплекс"
        placeholder="Найти комплекс"
        className={field + ' mt-4 w-full px-3'}
        value={query}
        onChange={(e) => update('q', e.target.value)}
      />
      <div className="my-2 grid grid-cols-[2fr_3fr] gap-2">
        <select
          aria-label="Категория"
          className={field}
          value={category}
          onChange={(e) => update('category', e.target.value)}
        >
          <option value="">Все группы</option>
          {Object.entries(categories).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="История выполнения"
          className={field}
          value={filter}
          onChange={(e) => update('filter', e.target.value)}
        >
          <option value="">Все комплексы</option>
          <option value="done">С результатом</option>
          <option value="due">Давно не повторял</option>
          <option value="new">Без результата</option>
          <option value="no-rx">Без Rx</option>
        </select>
      </div>
      <p className="mb-2 mt-4 text-xs font-semibold text-muted">
        Найдено · {rows.length}
        {filter === 'due' ? ' · от 90 дней без результата' : ''}
      </p>
      {!rows.length && (
        <button
          className="w-full rounded-xl bg-surface p-4 text-sm font-bold"
          onClick={() => setParams({}, { replace: true })}
        >
          Сбросить фильтры
        </button>
      )}
      <div className="space-y-3">
        {rows.map(({ wod, groups, age }) => {
          const url = '/wod/' + encodeURIComponent(wod.id);
          return (
            <article key={wod.id} className="rounded-2xl bg-surface px-4 py-1">
              <button className="flex w-full items-center gap-2 py-3 text-left" onClick={() => navigate(url)}>
                <div className="min-w-0 flex-1">
                  <h2 className="break-words text-lg">{wod.name}</h2>
                  <p className="text-xs text-muted">
                    {categories[wod.category]} · {age === null ? 'Без результата' : recency(age)}
                  </p>
                </div>
                <IconChevronRight size={18} className="text-muted" />
              </button>
              {groups.map((list) => {
                const key = variant(list[0]);
                const bests = annualBests(list);
                const a = bests.get(year - 1),
                  b = bests.get(year);
                return (
                  <button
                    key={key}
                    className="block w-full border-t border-white/10 py-3 text-left"
                    onClick={() => navigate(url + '?series=' + key)}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold">
                      <span>{variantLabel(list[0])}</span>
                      {a && b && <span className="text-accent">{comparison(b, a)}</span>}
                    </span>
                    <span className="mt-2 grid grid-cols-2 gap-2">
                      {[a, b].map((w, i) => (
                        <span
                          key={i}
                          className="flex flex-wrap items-baseline justify-between gap-1 rounded-lg bg-board px-2 py-1"
                        >
                          <span className="text-xs text-muted">{year - 1 + i}</span>
                          <strong className="tabular text-lg">{w ? scoreText(w) : '—'}</strong>
                        </span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </article>
          );
        })}
      </div>
    </main>
  );
}

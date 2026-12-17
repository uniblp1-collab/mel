import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { IconChevronLeft, IconChevronRight } from '../components/Icons';
import { useWods, useWorkouts } from '../lib/hooks';
import { todayISO } from '../lib/format';
import { comparison } from '../lib/analytics';
import {
  bestOf,
  annualBests,
  daysSince,
  recency,
  scoreText,
  seriesFor,
  variant,
  variantLabel,
} from '../lib/benchmarks';
import { fits, gear, moves } from '../lib/library';
import { WOD_FORMATS, type Workout } from '../types';

const options = (values: string[]) => values.map((value) => ({ value, label: value }));
const selectors = [
  { key: 'format', name: 'Формат', items: WOD_FORMATS },
  { key: 'minutes', name: 'Лимит, мин', items: options(['10', '15', '20', '25', '30', '45', '60']) },
  { key: 'gear', name: 'Инвентарь', items: options(Object.keys(gear)) },
  { key: 'without', name: 'Убрать инвентарь', items: options(Object.keys(gear)) },
  { key: 'move', name: 'Движение', items: options(Object.keys(moves)) },
  { key: 'exclude', name: 'Исключить', items: options(Object.keys(moves)) },
];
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
  const current = Number(today.slice(0, 4));
  const historyYears = workouts.map((w) => Number(w.date.slice(0, 4))).filter((y) => y >= 1000 && y <= 9999);
  const first = historyYears.reduce((a, b) => Math.min(a, b), current - 1);
  const last = historyYears.reduce((a, b) => Math.max(a, b), current);
  const years = Array.from({ length: last - first + 2 }, (_, i) => last - i);
  const year = years.includes(Number(params.get('year'))) ? Number(params.get('year')) : current;
  const requested = Number(params.get('base'));
  const base =
    years.includes(requested) && requested !== year ? requested : year === first - 1 ? year + 1 : year - 1;
  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key === 'base' && Number(value) === year) next.set('year', String(base));
    if (key === 'year' && Number(value) === base) next.set('base', String(year));
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const catalog = useMemo(() => {
    const entries = new Map<string, Workout[]>();
    for (const w of workouts) {
      if (!w.wodId || w.durationOnly || w.date > today) continue;
      const group = entries.get(w.wodId) ?? [];
      group.push(w);
      entries.set(w.wodId, group);
    }
    return wods.map((wod) => {
      const groups = seriesFor(entries.get(wod.id) ?? []);
      const last = groups[0]?.at(-1);
      const stale = groups
        .map((list) => bestOf(list)!)
        .filter((record) => daysSince(record.date, today) >= 90)
        .sort((a, b) => a.date.localeCompare(b.date));
      return { wod, groups, stale, age: last ? daysSince(last.date, today) : null };
    });
  }, [wods, workouts, today]);
  const count = selectors.filter(({ key }) => params.get(key)).length;
  const expanded = params.has('library');
  const rows = catalog
    .filter(
      ({ wod, age, groups, stale }) =>
        (filter !== 'stale' || !!stale.length) &&
        fits(wod, params) &&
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
      filter === 'stale'
        ? a.stale[0].date.localeCompare(b.stale[0].date)
        : a.age === null && b.age !== null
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
      <h1 className="text-2xl">Бенчмарки</h1>
      <p className="mt-1 text-sm text-muted">Лучшие результаты по годам</p>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        {['base', 'year'].map((key, i) => (
          <label
            key={key}
            className={
              'flex min-w-0 flex-col gap-1 text-xs text-muted ' +
              (i ? 'col-start-3 row-start-1' : 'col-start-1 row-start-1')
            }
          >
            {i ? 'Год сравнения' : 'Базовый год'}
            <select
              className={field + ' text-chalk'}
              value={i ? year : base}
              onChange={(e) => update(key, e.target.value)}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
        ))}
        <span aria-hidden className="col-start-2 row-start-1 py-3 text-muted">
          →
        </span>
      </div>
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
          <option value="stale">Рекорд · 90+ дней</option>
          <option value="due">Давно не повторял</option>
          <option value="new">Без результата</option>
          <option value="no-rx">Без Rx</option>
        </select>
      </div>
      <button
        className="mb-2 min-h-11 w-full rounded-xl bg-accent/10 text-sm font-bold text-accent"
        onClick={() => navigate('/generator')}
      >
        Тренировка на сегодня →
      </button>
      <section className="rounded-2xl bg-surface px-3">
        <button
          className="flex min-h-12 w-full items-center justify-between font-bold text-accent"
          aria-expanded={expanded}
          onClick={() => update('library', expanded ? '' : '1')}
        >
          Подобрать WOD {count ? '· ' + count : ''}
          <span aria-hidden>{expanded ? '−' : '+'}</span>
        </button>
        {expanded && (
          <div className="space-y-3 pb-3">
            <div className="grid grid-cols-2 gap-2">
              {selectors.map(({ key, name, items }) => (
                <label
                  key={key}
                  className={
                    'min-w-0 text-xs text-muted ' +
                    (key === 'format' || key === 'minutes' ? '' : 'col-span-2')
                  }
                >
                  {name}
                  <select
                    aria-label={name}
                    className="mt-1 min-h-11 w-full rounded-xl bg-board px-1 text-sm font-semibold text-chalk"
                    value={params.get(key) ?? ''}
                    onChange={(e) => update(key, e.target.value)}
                  >
                    <option value="">Не важно</option>
                    {items.map((i) => (
                      <option key={i.value} value={i.value}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Для своих WOD поиск по описанию. Проверьте состав WOD перед стартом. Лимит учитывает только
              AMRAP и EMOM с указанным временем.
            </p>
            {rows.length > 0 && (
              <button
                className="min-h-12 w-full rounded-xl bg-accent font-bold text-board"
                onClick={() =>
                  navigate('/wod/' + encodeURIComponent(rows[Math.floor(Math.random() * rows.length)].wod.id))
                }
              >
                Случайный WOD из {rows.length}
              </button>
            )}
            {count > 0 && (
              <button
                className="min-h-11 w-full text-sm font-bold text-accent"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  selectors.forEach(({ key }) => next.delete(key));
                  setParams(next, { replace: true });
                }}
              >
                Очистить подбор
              </button>
            )}
          </div>
        )}
      </section>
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
        {rows.map(({ wod, groups, age, stale }) => {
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
              {filter === 'stale' &&
                stale.map((r) => (
                  <p key={r.id} className="py-2 text-sm font-bold text-accent">
                    {variantLabel(r)} · {scoreText(r)} · без улучшения {daysSince(r.date, today)} дн.
                  </p>
                ))}
              {groups.map((list) => {
                const key = variant(list[0]);
                const bests = annualBests(list);
                const a = bests.get(base),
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
                          <span className="text-xs text-muted">{i ? year : base}</span>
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

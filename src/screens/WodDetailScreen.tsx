import { prescription } from '../lib/catalog';
import { wodTimer } from '../lib/wodTimer';
import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useWod, useWorkoutsForWod } from '../lib/hooks';
import { formatDate, todayISO } from '../lib/format';
import {
  annualBests,
  bestOf,
  chronological,
  daysSince,
  plot,
  recency,
  scoreText,
  seriesFor,
  variant,
  variantLabel,
} from '../lib/benchmarks';
import { comparison } from '../lib/analytics';
import { WorkoutCard } from '../components/WorkoutCard';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft } from '../components/Icons';
import type { Workout } from '../types';

function attemptDate(iso: string) {
  return formatDate(iso) + ' ' + iso.slice(0, 4);
}

function Performance({ list }: { list: Workout[] }) {
  const navigate = useNavigate();
  const best = bestOf(list)!;
  const last = list[list.length - 1];
  const annual = annualBests(list);
  const chart = plot(list);
  return (
    <>
      <p className="mb-2 mt-4 text-xs font-medium text-muted">
        С результатом · {list.length} · {recency(daysSince(last.date, todayISO()))}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {[best, last].map((w, i) => (
          <button
            key={i}
            onClick={() => navigate('/entry/' + w.id)}
            className="rounded-2xl bg-surface px-3 py-3 text-left"
          >
            <span className="block text-xs font-semibold text-muted">
              {i ? 'Последний' : 'Личный рекорд'}
            </span>
            <strong className={'tabular my-1 block text-xl ' + (i ? '' : 'text-accent')}>
              {scoreText(w)}
            </strong>
            <span className="text-xs text-muted">{attemptDate(w.date)}</span>
          </button>
        ))}
      </div>
      <h2 className="mb-2 mt-5 text-lg">Лучшие по годам</h2>
      <div className="divide-y divide-white/10 rounded-2xl bg-surface px-3">
        {[...annual].reverse().map(([year, w]) => {
          const previous = annual.get(year - 1);
          return (
            <button
              key={year}
              className="flex min-h-14 w-full items-center justify-between gap-2 py-2 text-left"
              onClick={() => navigate('/entry/' + w.id)}
            >
              <span>
                <strong>{year}</strong>
                <span className="block text-xs text-muted">{formatDate(w.date)}</span>
              </span>
              <span className="text-right">
                <strong className="tabular text-lg">{scoreText(w)}</strong>
                {previous && (
                  <span className="block text-xs text-muted">
                    {comparison(w, previous)} к {year - 1}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {chart.length > 1 && (
        <section aria-label="Динамика результатов" className="mt-4 rounded-2xl bg-surface p-3">
          <h2 className="text-sm">Динамика · выше лучше</h2>
          {last.resultType === 'rounds_reps' && (
            <p className="text-xs text-muted">По месту среди попыток, сначала раунды, затем повторы.</p>
          )}
          <div className="mt-2 h-36 text-accent">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ top: 10, left: 12, right: 12 }}>
                <CartesianGrid stroke="var(--color-surface-2)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={attemptDate}
                  stroke="var(--color-muted)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis hide domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--color-board)',
                    border: 0,
                    borderRadius: 12,
                    color: 'var(--color-chalk)',
                  }}
                  labelFormatter={(l) => attemptDate(l as string)}
                  formatter={(_v, _n, p) => [p.payload.label, 'Результат']}
                />
                <Line
                  isAnimationActive={false}
                  dataKey="value"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: 'currentColor' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </>
  );
}

export function WodDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const wod = useWod(id);
  const attempts = useWorkoutsForWod(id ?? '');
  const groups = useMemo(() => seriesFor(attempts), [attempts]);
  const list = groups.find((g) => variant(g[0]) === params.get('series')) ?? groups[0];
  const last = list?.at(-1);
  if (!wod) return null;
  const timer = wodTimer(wod, last?.scaling ?? 'rx');
  return (
    <main className="mx-auto max-w-lg px-4 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-[calc(env(safe-area-inset-top)+12px)]">
      <button
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/benchmarks'))}
        className="screen-back flex items-center gap-1 text-sm font-semibold text-muted"
      >
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="break-words text-3xl font-extrabold">{wod.name}</h1>
      <p className="mt-2 break-words text-sm text-muted">{wod.description}</p>
      {prescription(wod) && (
        <button
          className="min-h-12 text-sm font-bold text-accent"
          onClick={() => navigate('/generator?wod=' + encodeURIComponent(wod.id))}
        >
          Масштабировать и заменить движения →
        </button>
      )}
      {timer && (
        <button
          className="mt-4 min-h-12 w-full rounded-xl bg-surface font-bold text-accent"
          onClick={() => navigate('/timer', { state: { timer } })}
        >
          Открыть таймер · {timer.link.mode === 'fortime' ? 'For Time' : wod.format}
        </button>
      )}
      {list && (
        <div className="mt-4 flex flex-wrap gap-2">
          {groups.map((g) => (
            <button
              key={variant(g[0])}
              aria-pressed={g === list}
              onClick={() => setParams({ series: variant(g[0]) }, { replace: true })}
              className={
                'min-h-11 rounded-xl px-3 text-sm font-bold ' +
                (g === list ? 'bg-accent text-board' : 'bg-surface text-chalk')
              }
            >
              {variantLabel(g[0])}
            </button>
          ))}
        </div>
      )}
      {list && <Performance list={list} />}
      <button
        onClick={() =>
          navigate(
            last ? '/log?repeat=' + encodeURIComponent(last.id) : '/log?wod=' + encodeURIComponent(wod.id),
          )
        }
        className="mt-4 w-full rounded-xl bg-accent py-3 font-bold text-board"
      >
        {last ? 'Повторить · ' + variantLabel(last) : 'Записать первый результат'}
      </button>
      <h2 className="mb-2 mt-6 text-lg">Все попытки · {attempts.length}</h2>
      <div className="flex flex-col gap-2.5">
        {!attempts.length ? (
          <EmptyState title="Ещё не выполняли" description="Запишите первый результат по этому комплексу." />
        ) : (
          [...attempts]
            .sort(chronological)
            .reverse()
            .map((w) => (
              <div key={w.id} className="rounded-2xl bg-surface">
                <WorkoutCard workout={w} wodName={wod.name} showDate="year" />
                <p className="px-4 pb-3 text-xs text-muted">
                  {variantLabel(w)}
                  {w.photoId ? ' · Фото в записи' : ''}
                </p>
                {w.notes && <p className="whitespace-pre-wrap break-words px-4 pb-3 text-sm">{w.notes}</p>}
              </div>
            ))
        )}
      </div>
    </main>
  );
}

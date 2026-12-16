import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useWod, useWorkoutsForWod } from '../lib/hooks';
import { formatDate, formatResult } from '../lib/format';
import { WorkoutCard } from '../components/WorkoutCard';
import { EmptyState } from '../components/EmptyState';
import { IconChevronLeft } from '../components/Icons';
import type { Workout } from '../types';

function attemptDate(iso: string) {
  return formatDate(iso) + ' ' + iso.slice(0, 4);
}

function chartValue(w: Workout): number | null {
  switch (w.resultType) {
    case 'time':
      return w.result.timeSeconds != null ? -w.result.timeSeconds : null;
    case 'rounds_reps':
      return w.result.rounds != null ? w.result.rounds + (w.result.reps ?? 0) / 100 : null;
    case 'weight_reps':
      return w.result.weightKg ?? null;
    case 'emom_minutes':
      return w.result.emomMinutes ?? null;
    case 'max_reps':
      return w.result.reps ?? null;
    default:
      return null;
  }
}

export function WodDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const wod = useWod(id);
  const attempts = useWorkoutsForWod(id ?? '');

  const chartData = useMemo(
    () =>
      (attempts ?? [])
        .map((w) => ({ date: w.date, value: chartValue(w), label: formatResult(w.result, w.resultType) }))
        .filter((d) => d.value != null),
    [attempts],
  );

  const bestRx = useMemo(() => bestOf(attempts ?? [], 'rx'), [attempts]);
  const bestScaled = useMemo(() => bestOf(attempts ?? [], 'scaled'), [attempts]);

  if (!wod) return null;

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>

      <h1 className="text-[24px] font-extrabold text-chalk">{wod.name}</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">{wod.description}</p>

      <button onClick={()=>navigate("/log?wod="+encodeURIComponent(wod.id))} className="mt-4 w-full rounded-xl bg-accent py-3 font-bold text-board">{attempts?.length?"Записать результат":"Записать первый результат"}</button>
      <div className="mt-4 flex gap-3">
        {bestRx && (
          <div className="flex-1 rounded-xl bg-surface px-4 py-3">
            <p className="text-[11px] font-semibold uppercase text-muted">Лучший · Rx</p>
            <p className="tabular mt-1 text-[18px] font-bold text-chalk">{formatResult(bestRx.result, bestRx.resultType)}</p>
          </div>
        )}
        {bestScaled && (
          <div className="flex-1 rounded-xl bg-surface px-4 py-3">
            <p className="text-[11px] font-semibold uppercase text-muted">Лучший · Scaled</p>
            <p className="tabular mt-1 text-[18px] font-bold text-chalk">
              {formatResult(bestScaled.result, bestScaled.resultType)}
            </p>
          </div>
        )}
      </div>

      {chartData.length >= 2 && (
        <div className="mt-6 h-48 rounded-xl bg-surface p-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={attemptDate} stroke="#7b8196" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis hide domain={['auto', 'auto']} />
              <Tooltip
                contentStyle={{ background: '#12141a', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12 }}
                labelFormatter={(l) => attemptDate(l as string)}
                formatter={(_v, _n, p) => [p.payload.label, 'Результат']}
              />
              <Line type="monotone" dataKey="value" stroke="#c6ff3d" strokeWidth={2.5} dot={{ r: 3, fill: '#c6ff3d' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <h2 className="mb-2 mt-6 text-[13px] font-semibold uppercase tracking-wide text-muted">История попыток</h2>
      <div className="flex flex-col gap-2.5">
        {(attempts ?? []).length === 0 ? (
          <EmptyState title="Ещё не выполняли" description="Запишите первый результат по этому комплексу." />
        ) : (
          [...(attempts ?? [])]
            .reverse()
            .map((w) => <WorkoutCard key={w.id} workout={w} wodName={wod.name} showDate="year" />)
        )}
      </div>
    </div>
  );
}

function bestOf(attempts: Workout[], scaling: Workout['scaling']): Workout | null {
  const list = attempts.filter((w) => w.scaling === scaling);
  if (list.length === 0) return null;
  return list.reduce((best, w) => {
    const bv = chartValue(best);
    const wv = chartValue(w);
    if (bv == null) return w;
    if (wv == null) return best;
    return wv > bv ? w : best;
  });
}


import { StrengthGoals } from '../components/StrengthGoals';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkouts, useWods } from '../lib/hooks';
import { strengthGroups, progress } from '../lib/strengthProgress';
import { percentTable } from '../lib/calc';

const kg = (n: number | undefined) => (n == null ? '—' : n.toLocaleString('ru-RU') + ' кг');
const date = (d: string) => d.split('-').reverse().join('.');
const metrics = { fact: 'Факт', estimate: 'Оценка', volume: 'Тоннаж' };
type Metric = keyof typeof metrics;
function peak(data: ReturnType<typeof progress>, metric: Metric) {
  const points = data.flatMap((p) => p[metric] ?? []);
  return points.length ? Math.max(...points) : undefined;
}

export function StrengthScreen() {
  const workouts = useWorkouts(),
    wods = useWods();
  const groups = useMemo(() => strengthGroups(workouts, wods), [workouts, wods]);
  const [key, setKey] = useState('');
  const [reps, setReps] = useState(1);
  const [metric, setMetric] = useState<Metric>('fact');
  const navigate = useNavigate();
  const group = groups.find((g) => g.key === key) ?? groups[0];
  const data = useMemo(() => progress(group?.rows ?? [], reps), [group, reps]);
  const singles = reps === 1 ? data : progress(group?.rows ?? [], 1);
  const max = peak(singles, 'fact'),
    base = max ?? peak(singles, 'estimate');
  const points = data.flatMap((p) => (p[metric] == null ? [] : [{ value: p[metric], date: p.date }]));
  const high = peak(data, metric);
  const low = points.length ? Math.min(...points.map((p) => p.value)) : 0;
  const xy = points.map(({ value }, i) => ({
    x: points.length === 1 ? 150 : 6 + (288 * i) / (points.length - 1),
    y: high === low ? 56 : 102 - (92 * (value - low)) / ((high ?? 0) - low),
  }));
  const last = points.at(-1),
    delta = last && points.length > 1 ? +(last.value - points.at(-2)!.value).toFixed(2) : undefined;
  const toggle = (active: boolean) =>
    'min-h-11 flex-1 rounded-xl text-sm font-bold ' +
    (active ? 'bg-accent text-board' : 'bg-surface-2 text-chalk');
  return (
    <main className="space-y-4 px-4 py-2">
      <button className="min-h-11 text-sm font-bold text-accent" onClick={() => navigate('/stats')}>
        ← Аналитика
      </button>
      <h1 className="text-2xl font-extrabold">Силовой прогресс</h1>
      <StrengthGoals groups={groups} selected={group?.key} reps={reps} />
      {!group ? (
        <section className="space-y-4 rounded-2xl bg-surface p-4">
          <p>Для первого графика запишите вес и повторы в силовом блоке.</p>
          <button className="min-h-11 font-bold text-accent" onClick={() => navigate('/log')}>
            Записать тренировку →
          </button>
        </section>
      ) : (
        <>
          <select
            className="w-full truncate rounded-xl bg-surface p-3 font-semibold"
            aria-label="Упражнение"
            value={group.key}
            onChange={(e) => setKey(e.target.value)}
          >
            {groups.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>
          <section className="space-y-3 rounded-2xl bg-surface p-3">
            <div className="flex gap-1">
              {(Object.keys(metrics) as Metric[]).map((m) => (
                <button
                  key={m}
                  aria-pressed={metric === m}
                  className={toggle(metric === m)}
                  onClick={() => setMetric(m)}
                >
                  {metrics[m]}
                </button>
              ))}
            </div>
            {metric !== 'volume' && (
              <div className="flex gap-1">
                {[1, 3, 5, 10].map((n) => (
                  <button
                    key={n}
                    className={toggle(reps === n)}
                    aria-pressed={reps === n}
                    onClick={() => setReps(n)}
                  >
                    {n}ПМ
                  </button>
                ))}
              </div>
            )}
            {last ? (
              <>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted">Последний · {date(last.date)}</p>
                    <strong className="tabular text-3xl">{kg(last.value)}</strong>
                  </div>
                  <div className="text-right text-sm">
                    <p>Лучший · {kg(high)}</p>
                    {delta != null && (
                      <p className="tabular text-accent">
                        {delta > 0 ? '+' : ''}
                        {kg(delta)} к прошлому
                      </p>
                    )}
                  </div>
                </div>
                <svg
                  viewBox="0 0 300 112"
                  className="w-full text-accent"
                  role="img"
                  aria-label={metrics[metric] + ' по порядку записей, значения в истории ниже'}
                >
                  {[10, 56, 102].map((y) => (
                    <path
                      key={y}
                      d={'M0 ' + y + 'h300'}
                      stroke="currentColor"
                      opacity=".18"
                      strokeDasharray="3 4"
                    />
                  ))}
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    points={xy.map((p) => p.x + ',' + p.y).join(' ')}
                  />
                  {xy.map(({ x, y }, i) => (
                    <circle key={i} cx={x} cy={y} fill="currentColor" r={i === xy.length - 1 ? 4 : 2.5}>
                      <title>
                        {date(points[i].date)} · {kg(points[i].value)}
                      </title>
                    </circle>
                  ))}
                </svg>
                <div className="flex justify-between text-xs text-muted">
                  <span>{date(points[0].date)}</span>
                  <span>{date(last.date)}</span>
                </div>
              </>
            ) : (
              <p className="py-4 text-sm">
                Нет данных для {reps}ПМ. Попробуйте другой режим или число повторов.
              </p>
            )}
            <p className="text-xs text-muted">
              {metric === 'fact'
                ? 'Лучший вес ровно на выбранное число повторов в каждом блоке.'
                : metric === 'volume'
                  ? 'Сумма веса × повторы по всем подходам блока.'
                  : 'Оценка по Эпли из подходов на 1–10 повторов, кроме выбранного числа. В рекорды не входит.'}
            </p>
          </section>
          <button
            className="min-h-11 w-full rounded-xl bg-surface font-bold text-accent"
            onClick={() => navigate('/calculator')}
          >
            Калькулятор блинов →
          </button>
          {base != null && base > 0 && (
            <details className="rounded-2xl bg-surface px-4">
              <summary className="cursor-pointer py-4 font-bold">Рабочие веса · % от 1ПМ</summary>
              <p className="text-sm text-muted">
                {max != null ? 'Фактический' : 'Расчётный'} 1ПМ · {kg(base)} · шаг 2,5 кг
              </p>
              <div className="grid grid-cols-2 gap-x-4 py-3">
                {percentTable(base).map((p) => (
                  <button
                    aria-label={'Собрать ' + p.percent + '% на штанге'}
                    onClick={() => navigate('/calculator?kg=' + p.weightKg)}
                    key={p.percent}
                    className="flex flex-wrap justify-between border-t border-muted/20 py-2 text-sm"
                  >
                    <span>{p.percent}%</span>
                    <strong>{kg(p.weightKg)}</strong>
                  </button>
                ))}
              </div>
            </details>
          )}
          <h2 className="font-bold">История · {data.length}</h2>
          <div className="divide-y divide-muted/20 rounded-2xl bg-surface px-3">
            {data
              .slice()
              .reverse()
              .map((p) => (
                <button
                  key={p.id}
                  className="block w-full py-3 text-left"
                  onClick={() => navigate('/entry/' + encodeURIComponent(p.id))}
                >
                  <span className="flex justify-between gap-2 text-sm">
                    <span>{date(p.date)}</span>
                    <strong>{kg(p[metric])} →</strong>
                  </span>
                  {p.record && metric === 'fact' && (
                    <span className="text-xs font-bold text-accent">Новый рекорд · {reps}ПМ</span>
                  )}
                  <span className="mt-1 block text-xs text-muted">
                    {p.sets.map((s) => kg(s.weightKg) + ' × ' + s.reps).join(' · ')}
                  </span>
                </button>
              ))}
          </div>
        </>
      )}
    </main>
  );
}

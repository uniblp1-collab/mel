import { complete, values, volume } from '../lib/strength';
import { useState, useEffect } from 'react';
import type { StrengthSet } from '../types';

function WeightField({
  value,
  index,
  change,
}: {
  value?: number;
  index: number;
  change: (v: string) => void;
}) {
  const [typing, setTyping] = useState<string | null>(null);
  return (
    <input
      className="min-w-0 w-full rounded-xl bg-board p-2 text-base text-chalk"
      inputMode="decimal"
      aria-label={'Вес подхода ' + (index + 1)}
      value={typing ?? value ?? ''}
      onBlur={() => setTyping(null)}
      onChange={(e) => {
        const v = e.target.value;
        if (!/^\d*([.,]\d*)?$/.test(v)) return;
        setTyping(v);
        change(v === '.' || v === ',' ? '' : v);
      }}
    />
  );
}

function duration() {
  try {
    const n = Number(localStorage.getItem('45rep-rest') ?? 90);
    if ([0, 30, 60, 90, 120, 180, 300].includes(n)) return n;
  } catch {
    /* Storage unavailable */
  }
  return 90;
}

export function FirstSet({ result, start }: { result: StrengthSet; start: (sets: StrengthSet[]) => void }) {
  if (!complete(result)) return null;
  const seconds = duration();
  return (
    <button
      className="min-h-11 rounded-xl bg-accent/10 px-3 text-sm font-bold text-accent"
      onClick={() =>
        start([
          { ...values(result), done: true, restUntil: seconds ? Date.now() + seconds * 1000 : undefined },
        ])
      }
    >
      ✓ Выполнен{seconds ? ' · отдых ' + seconds + ' с' : ''}
    </button>
  );
}

export function StrengthSets({
  sets,
  previous,
  onChange,
}: {
  sets: StrengthSet[];
  previous?: StrengthSet[];
  onChange: (sets: StrengthSet[]) => void;
}) {
  function update(i: number, key: 'weightKg' | 'reps', value: string) {
    const number = value === '' ? undefined : Number(value.replace(',', '.'));
    if (number !== undefined && !Number.isFinite(number)) return;
    onChange(sets.map((s, index) => (index === i ? { ...values(s), [key]: number } : s)));
  }
  const [seconds, setSeconds] = useState(duration);
  const [now, setNow] = useState(Date.now);
  const end = sets.reduce((last, s) => Math.max(last, s.restUntil ?? 0), 0);
  const remaining = Math.max(0, Math.ceil((end - now) / 1000));
  const active = remaining > 0;
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active]);
  function toggle(i: number) {
    const t = Date.now();
    setNow(t);
    onChange(
      sets.map((s, j) =>
        j === i
          ? { ...values(s), done: !s.done, restUntil: !s.done && seconds ? t + seconds * 1000 : undefined }
          : sets[i].done
            ? s
            : { ...s, restUntil: undefined },
      ),
    );
  }
  function stop() {
    onChange(sets.map((s) => ({ ...s, restUntil: undefined })));
  }
  const input = 'min-w-0 w-full rounded-xl bg-board p-2 text-base';
  return (
    <section className="space-y-3 rounded-2xl bg-surface p-3" aria-label="Силовые подходы">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">
          Подходы · {sets.filter((s) => s.done).length}/{sets.length}
        </h3>
        <label className="text-sm">
          Отдых{' '}
          <select
            aria-label="Отдых между подходами"
            className="min-h-11 rounded-xl bg-board px-2"
            value={seconds}
            onChange={(e) => {
              setSeconds(+e.target.value);
              try {
                localStorage.setItem('45rep-rest', e.target.value);
              } catch {
                /* Current form only */
              }
              if (end) stop();
            }}
          >
            {[0, 30, 60, 90, 120, 180, 300].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' с' : 'Выкл.'}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!!end && (
        <div className="sticky top-2 z-10 flex min-h-12 items-center justify-between rounded-xl bg-accent px-3 text-board">
          <strong className="tabular">
            {active
              ? 'Отдых · ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
              : 'Отдых завершён'}
          </strong>
          <button className="min-h-11 text-sm font-bold" onClick={stop}>
            {active ? 'Пропустить' : 'Закрыть'}
          </button>
        </div>
      )}
      {sets.map((s, i) => (
        <div key={i} className="border-t border-muted/20 pt-2">
          <div className="grid grid-cols-[44px_1fr_1fr_32px] items-center gap-2">
            <button
              className={
                'mt-4 size-11 rounded-xl font-bold ' +
                (s.done ? 'bg-accent text-board' : 'bg-surface-2 text-chalk disabled:opacity-50')
              }
              disabled={!complete(s)}
              aria-pressed={!!s.done}
              aria-label={'Выполнен подход ' + (i + 1)}
              onClick={() => toggle(i)}
            >
              {s.done ? '✓' : i + 1}
            </button>
            <label className="min-w-0 text-xs text-muted">
              Вес, кг
              <WeightField value={s.weightKg} index={i} change={(v) => update(i, 'weightKg', v)} />
            </label>
            <label className="min-w-0 text-xs text-muted">
              Повторы
              <input
                className={input + ' text-chalk'}
                inputMode="numeric"
                aria-label={'Повторы подхода ' + (i + 1)}
                value={s.reps ?? ''}
                onChange={(e) => update(i, 'reps', e.target.value)}
              />
            </label>
            <button
              aria-label={'Удалить подход ' + (i + 1)}
              className="mt-4 min-h-11 text-xl text-muted"
              onClick={() => onChange(sets.filter((_, idx) => idx !== i))}
            >
              ×
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-1">
            {previous?.[i] && (
              <p className="pt-1 text-xs text-muted">
                В прошлый раз · {previous[i].weightKg} кг × {previous[i].reps}
              </p>
            )}
            {i > 0 && complete(sets[i - 1]) && (
              <button
                className="min-h-11 text-xs font-bold text-accent"
                onClick={() => onChange(sets.map((item, j) => (j === i ? values(sets[i - 1]) : item)))}
              >
                Копировать №{i}
              </button>
            )}
          </div>
        </div>
      ))}
      <button
        className="min-h-11 w-full rounded-xl bg-surface-2 text-sm font-bold"
        disabled={sets.length >= 1000}
        onClick={() => onChange([...sets, sets.at(-1)?.done ? values(sets.at(-1)!) : {}])}
      >
        Добавить подход
      </button>
      <p className="text-xs text-muted">
        Сохраняются все заполненные подходы · {+volume(sets).toFixed(2)} кг. Нажмите номер для отметки и
        отдыха. В рекорды пойдёт самый тяжёлый подход. При равном весе — с большим числом повторов.
      </p>
    </section>
  );
}

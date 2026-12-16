import { useState } from 'react';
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

export function StrengthSets({
  sets,
  previous,
  onChange,
}: {
  sets: StrengthSet[];
  previous?: StrengthSet[];
  onChange: (sets: StrengthSet[]) => void;
}) {
  function update(i: number, key: keyof StrengthSet, value: string) {
    const number = value === '' ? undefined : Number(value.replace(',', '.'));
    if (number !== undefined && !Number.isFinite(number)) return;
    onChange(sets.map((s, index) => (index === i ? { ...s, [key]: number } : s)));
  }
  const input = 'min-w-0 w-full rounded-xl bg-board p-2 text-base';
  return (
    <section className="space-y-3 rounded-2xl bg-surface p-3" aria-label="Силовые подходы">
      <h3 className="font-bold">Подходы</h3>
      {sets.map((s, i) => (
        <div key={i}>
          <div className="grid grid-cols-[24px_1fr_1fr_36px] items-center gap-2">
            <strong className="text-center text-sm text-muted">{i + 1}</strong>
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
              className="mt-4 text-xl text-muted"
              onClick={() => onChange(sets.filter((_, idx) => idx !== i))}
            >
              ×
            </button>
          </div>
          {previous?.[i] && (
            <p className="pl-8 pt-1 text-xs text-muted">
              В прошлый раз · {previous[i].weightKg} кг × {previous[i].reps}
            </p>
          )}
        </div>
      ))}
      <button
        className="min-h-11 w-full rounded-xl bg-surface-2 text-sm font-bold"
        disabled={sets.length >= 1000}
        onClick={() => onChange([...sets, {}])}
      >
        Добавить подход
      </button>
      <p className="text-xs text-muted">
        В рекорды пойдёт самый тяжёлый подход. При равном весе — с большим числом повторов.
      </p>
    </section>
  );
}

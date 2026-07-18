import type { Result, ResultType } from '../types';
import { parseTime } from '../lib/format';

interface Props {
  resultType: ResultType;
  result: Result;
  onChange: (result: Result) => void;
}

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  suffix,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  suffix?: string;
}) {
  return (
    <label className="flex flex-1 flex-col gap-1.5">
      <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      <div className="flex items-center gap-1.5 rounded-xl bg-surface px-3.5 py-3">
        <input
          inputMode="decimal"
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === '' ? undefined : Number(v));
          }}
          className="tabular w-full bg-transparent text-[20px] font-bold text-chalk outline-none placeholder:text-muted"
        />
        {suffix && <span className="text-[13px] text-muted">{suffix}</span>}
      </div>
    </label>
  );
}

export function ResultInput({ resultType, result, onChange }: Props) {
  if (resultType === 'time') {
    return (
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Время (мм:сс)</span>
        <input
          inputMode="numeric"
          placeholder="12:34"
          defaultValue={result.timeSeconds != null ? formatFromSeconds(result.timeSeconds) : ''}
          onBlur={(e) => onChange({ ...result, timeSeconds: parseTime(e.target.value) })}
          className="tabular rounded-xl bg-surface px-3.5 py-3 text-[24px] font-bold text-chalk outline-none placeholder:text-muted"
        />
      </label>
    );
  }

  if (resultType === 'rounds_reps') {
    return (
      <div className="flex gap-3">
        <NumberField label="Раунды" value={result.rounds} onChange={(v) => onChange({ ...result, rounds: v })} placeholder="0" />
        <NumberField label="+ Повторения" value={result.reps} onChange={(v) => onChange({ ...result, reps: v })} placeholder="0" />
      </div>
    );
  }

  if (resultType === 'weight_reps') {
    return (
      <div className="flex gap-3">
        <NumberField
          label="Вес"
          value={result.weightKg}
          onChange={(v) => onChange({ ...result, weightKg: v })}
          placeholder="0"
          suffix="кг"
        />
        <NumberField label="Повторения" value={result.reps} onChange={(v) => onChange({ ...result, reps: v })} placeholder="0" />
      </div>
    );
  }

  if (resultType === 'emom_minutes') {
    return (
      <NumberField
        label="Завершено минут"
        value={result.emomMinutes}
        onChange={(v) => onChange({ ...result, emomMinutes: v })}
        placeholder="0"
        suffix="мин"
      />
    );
  }

  return (
    <NumberField label="Повторения" value={result.reps} onChange={(v) => onChange({ ...result, reps: v })} placeholder="0" />
  );
}

function formatFromSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = Math.round(total % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

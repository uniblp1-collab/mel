import { useEffect, useRef, useState } from 'react';
import type { Result, ResultType } from '../types';

interface Props {
  resultType: ResultType;
  result: Result;
  onChange: (result: Result) => void;
}

/** Поле времени по маске мм:сс — разделитель всегда на месте, минуты и секунды
 *  максимум по 2 цифры, секунды 0–59. После двух цифр минут фокус сам уходит
 *  на секунды. */
function TimeField({ seconds, onChange }: { seconds?: number; onChange: (s?: number) => void }) {
  const [min, setMin] = useState(seconds != null ? String(Math.floor(seconds / 60)) : '');
  const [sec, setSec] = useState(seconds != null ? String(seconds % 60).padStart(2, '0') : '');
  const secRef = useRef<HTMLInputElement>(null);

  // Синхронизация при внешней смене значения (загрузка записи для редактирования).
  useEffect(() => {
    const localTotal = min === '' && sec === '' ? undefined : Number(min || '0') * 60 + Number(sec || '0');
    if (localTotal === seconds) return;
    setMin(seconds != null ? String(Math.floor(seconds / 60)) : '');
    setSec(seconds != null ? String(seconds % 60).padStart(2, '0') : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  function commit(m: string, s: string) {
    if (m === '' && s === '') {
      onChange(undefined);
      return;
    }
    onChange(Number(m || '0') * 60 + Number(s || '0'));
  }

  function handleMin(v: string) {
    const d = v.replace(/\D/g, '').slice(0, 2);
    setMin(d);
    commit(d, sec);
    // После двух цифр минут автоматически переходим к секундам.
    if (d.length === 2) {
      secRef.current?.focus();
      secRef.current?.select();
    }
  }

  function handleSec(v: string) {
    const d = v.replace(/\D/g, '').slice(0, 2);
    setSec(d);
    commit(min, d);
  }

  return (
    <div className="flex flex-col gap-1"><div className="flex items-center rounded-xl bg-surface px-4 py-3">
      <input
        inputMode="numeric"
        maxLength={2}
        value={min}
        placeholder="0"
        onChange={(e) => handleMin(e.target.value)}
        aria-label="Минуты"
        className="tabular w-full min-w-0 flex-1 bg-transparent text-right text-[26px] font-bold text-chalk outline-none placeholder:text-muted"
      />
      <span className="px-2 text-[26px] font-bold text-muted">:</span>
      <input
        ref={secRef}
        inputMode="numeric"
        maxLength={2}
        value={sec}
        placeholder="00"
        onChange={(e) => handleSec(e.target.value)}
        onBlur={() => {if(sec==='')return;const total=Number(min||0)*60+Number(sec);setMin(String(Math.floor(total/60)));setSec(String(total%60).padStart(2,'0'));}}
        aria-label="Секунды"
        className="tabular w-full min-w-0 flex-1 bg-transparent text-[26px] font-bold text-chalk outline-none placeholder:text-muted"
      />
    </div>{Number(sec)>59&&<p role="status" className="text-xs text-muted">Будет записано {Math.floor((Number(min||0)*60+Number(sec))/60)}:{String(Number(sec)%60).padStart(2,"0")}</p>}</div>
  );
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
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      <div className="flex min-w-0 items-center gap-1.5 rounded-xl bg-surface px-3.5 py-3">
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
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Время (мм:сс)</span>
        <TimeField seconds={result.timeSeconds} onChange={(s) => onChange({ ...result, timeSeconds: s })} />
      </div>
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
      <div className="space-y-1">
        <p className="text-xs text-muted">Время EMOM · минуты и секунды</p>
        <TimeField seconds={result.emomMinutes == null ? undefined : Math.round(result.emomMinutes * 60)}
          onChange={s=>onChange({...result,emomMinutes:s==null?undefined:s/60})}/>
      </div>
    );
  }

  return (
    <NumberField label="Повторения" value={result.reps} onChange={(v) => onChange({ ...result, reps: v })} placeholder="0" />
  );
}

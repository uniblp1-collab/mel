import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTimer, elapsed, type Session } from '../store/timerStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  type Plan,
  type Run,
  type Stage,
  type StageKind,
  stageNames,
  stage,
  describe,
  position,
  total,
  lengthOf,
  validPlan,
} from '../lib/sequence';
import { formatTime, todayISO } from '../lib/format';
import {
  initAudio,
  releaseWakeLock,
  requestWakeLock,
  goBeep,
  countdownBeep,
  finalBeep,
} from '../lib/timerAudio';
import { ResultInput } from '../components/ResultInput';
import { useMemberships } from '../lib/hooks';
import { recordSession, blank } from '../lib/templates';
import { resultTypeForFormat, type Result, type WodFormat } from '../types';

const primary = 'w-full min-h-12 rounded-xl bg-accent text-board font-bold disabled:opacity-40';
const secondary = 'min-h-11 rounded-xl bg-surface-2 px-3 text-sm font-bold';
const field = 'mt-1 min-h-11 w-full min-w-0 rounded-xl bg-board p-2 text-base text-chalk';
const page = 'mx-auto max-w-lg space-y-4 px-4 pb-10 pt-[calc(env(safe-area-inset-top)+12px)]';
const example = (): Plan => ({
  name: 'Тренировка',
  stages: [stage('warmup'), stage('emom'), stage('rest'), stage('amrap')],
});

function Numeric({
  label,
  value,
  change,
  max = 99,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  max?: number;
}) {
  return (
    <label className="min-w-0 text-xs text-muted">
      {label}
      <input
        className={field}
        inputMode="numeric"
        placeholder="0"
        value={value || ''}
        onChange={(e) => {
          if (/^\d{0,4}$/.test(e.target.value) && +e.target.value <= max) change(+e.target.value);
        }}
      />
    </label>
  );
}

export function Builder() {
  const navigate = useNavigate();
  const { settings, update } = useSettingsStore();
  const plans = settings.sequences ?? [];
  const [initial] = useState(example);
  const plan = useTimer((s) => s.sequenceDraft) ?? initial;
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = validPlan(plan);
  const duration = plan.stages.reduce((n, s) => n + lengthOf(s), 0);
  function change(next: Plan) {
    useTimer.setState({ sequenceDraft: next });
    setStatus('');
  }
  function stages(next: Stage[]) {
    change({ ...plan, stages: next });
  }
  function move(i: number, d: number) {
    const next = plan.stages.slice();
    next.splice(i + d, 0, ...next.splice(i, 1));
    stages(next);
  }
  async function save(remove?: Plan) {
    const name = remove?.name ?? plan.name.trim();
    if (
      remove
        ? !confirm('Удалить план «' + name + '»?')
        : plans.some((p) => p.name === name) && !confirm('Заменить план «' + name + '»?')
    )
      return;
    setBusy(true);
    try {
      const rest = plans.filter((p) => p.name !== name);
      await update({ sequences: remove ? rest : [{ ...plan, name }, ...rest] });
      setStatus(remove ? 'План удалён' : 'План сохранён');
    } catch {
      setStatus('Не удалось сохранить изменения. Повторите попытку.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={page}>
      <button
        className="min-h-11 text-sm font-bold text-accent"
        onClick={() => navigate('/timer', { replace: true })}
      >
        ← Таймер
      </button>
      <h1 className="text-2xl font-extrabold">Последовательность</h1>
      {plans.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold">Мои планы</h2>
          {plans.map((p) => (
            <div key={p.name} className="flex items-center rounded-xl bg-surface">
              <button
                className="min-h-12 min-w-0 flex-1 truncate px-3 text-left"
                onClick={() => {
                  if (
                    JSON.stringify(plan) === JSON.stringify(initial) ||
                    confirm('Загрузить план вместо текущего черновика?')
                  )
                    change(p);
                }}
              >
                {p.name}
              </button>
              <button
                disabled={busy}
                className="size-11"
                aria-label={'Удалить план ' + p.name}
                onClick={() => save(p)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="rounded-2xl bg-surface p-3">
        <label className="text-sm">
          Название занятия
          <input
            className={field}
            value={plan.name}
            onChange={(e) => change({ ...plan, name: e.target.value })}
          />
        </label>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm text-muted">Этапов · {plan.stages.length}</span>
          <strong className="tabular text-2xl text-accent">{formatTime(duration)}</strong>
        </div>
      </div>
      {plan.stages.map((s, i) => {
        function patch(part: Partial<Stage>) {
          stages(plan.stages.map((x, j) => (i === j ? { ...s, ...part } : x)));
        }
        const interval = s.kind === 'emom' || s.kind === 'tabata';
        return (
          <article key={s.id} className="space-y-2 rounded-2xl bg-surface p-3">
            <div className="flex items-center gap-1">
              <strong className="mr-auto text-sm text-accent">
                {i + 1} · {formatTime(lengthOf(s))}
              </strong>
              <button
                className="size-11 disabled:opacity-25"
                aria-label={'Этап ' + (i + 1) + ' выше'}
                disabled={!i}
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                className="size-11 disabled:opacity-25"
                aria-label={'Этап ' + (i + 1) + ' ниже'}
                disabled={!plan.stages[i + 1]}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                className="size-11"
                aria-label={'Удалить этап ' + (i + 1)}
                onClick={() => stages(plan.stages.filter((x) => x !== s))}
              >
                ×
              </button>
            </div>
            <select
              aria-label={'Тип этапа ' + (i + 1)}
              className={field}
              value={s.kind}
              onChange={(e) => {
                const next = stage(e.target.value as StageKind);
                patch({ ...next, id: s.id, name: s.name === stageNames[s.kind] ? next.name : s.name });
              }}
            >
              {Object.entries(stageNames).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
            <input
              aria-label={'Название этапа ' + (i + 1)}
              className={field}
              value={s.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
            {s.kind !== 'rest' && s.kind !== 'warmup' && (
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={!!s.scaled}
                  onChange={(e) => patch({ scaled: e.target.checked })}
                />
                Scaled
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              {interval ? (
                <>
                  <Numeric label="Раунды" value={s.rounds} change={(rounds) => patch({ rounds })} />
                  <Numeric
                    label={s.kind === 'emom' ? 'Интервал, с' : 'Работа, с'}
                    value={s.seconds}
                    max={5999}
                    change={(seconds) => patch({ seconds })}
                  />
                  {s.kind === 'tabata' && (
                    <Numeric label="Отдых, с" value={s.rest} max={5999} change={(rest) => patch({ rest })} />
                  )}
                </>
              ) : (
                <>
                  <Numeric
                    label={s.kind === 'fortime' ? 'Лимит, мин' : 'Минуты'}
                    value={Math.floor(s.seconds / 60)}
                    change={(m) => patch({ seconds: m * 60 + (s.seconds % 60) })}
                  />
                  <Numeric
                    label="Секунды"
                    max={59}
                    value={s.seconds % 60}
                    change={(v) => patch({ seconds: Math.floor(s.seconds / 60) * 60 + v })}
                  />
                </>
              )}
            </div>
          </article>
        );
      })}
      <button
        className={secondary + ' w-full'}
        disabled={plan.stages.length >= 50}
        onClick={() => stages([...plan.stages, stage('fortime')])}
      >
        + Добавить этап
      </button>
      <p className="text-xs text-muted">
        Этапы сменяются автоматически. Для For Time задайте лимит и нажмите «Завершить этап», когда закончите
        раньше. В Tabata после последней работы отдых не добавляется.
      </p>
      {!valid && (
        <p role="alert" className="text-sm text-danger">
          Укажите названия, положительную длительность и число раундов. Нужен хотя бы один рабочий этап.
        </p>
      )}
      <button className={secondary + ' w-full'} disabled={!valid || busy} onClick={() => save()}>
        Сохранить план
      </button>
      {status && <p role="status">{status}</p>}
      <button
        className={primary}
        disabled={!valid || busy}
        onClick={() => {
          initAudio();
          goBeep();
          useTimer.setState({ sequenceDraft: plan });
          useTimer.getState().beginSequence(plan);
          window.scrollTo(0, 0);
        }}
      >
        Старт · {formatTime(duration)}
      </button>
    </main>
  );
}

function discard() {
  if (confirm('Сбросить замер и несохранённые результаты? План останется.')) useTimer.getState().reset();
}

export function SequenceRun({ session, run }: { session: Session; run: Run }) {
  const { pause, resume, advance, finish, revise } = useTimer();
  const navigate = useNavigate();
  const [ms, setMs] = useState(() => elapsed(session));
  const running = session.status === 'running';
  useEffect(() => {
    if (!running) return;
    let previous = position(run, elapsed(session));
    const tick = () => {
      const value = elapsed(session),
        current = position(run, value);
      if (!current) {
        finish();
        finalBeep();
        return;
      }
      if (
        previous &&
        (previous.index !== current.index ||
          previous.round !== current.round ||
          previous.rest !== current.rest)
      )
        goBeep();
      else if (previous?.left !== current.left && current.left <= 3) countdownBeep();
      previous = current;
      setMs(value);
    };
    const wake = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
        tick();
      }
    };
    wake();
    const id = setInterval(tick, 150);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', wake);
      releaseWakeLock();
    };
  }, [session, run, finish, running]);
  if (session.status === 'done') return <Review run={run} id={session.id} />;
  const value = running ? Math.max(session.base, ms) : session.base;
  const p = position(run, value);
  if (!p) return null;
  const next = run.plan.stages[p.index + 1];
  const previous = p.s.kind === 'rest' ? run.plan.stages[p.index - 1] : undefined;
  return (
    <main className="timer-wall sequence-wall">
      <div className="flex items-center justify-between gap-2">
        <button className="min-h-11 shrink-0 text-sm" onClick={() => navigate('/')}>
          Свернуть
        </button>
        <strong className="truncate">{run.plan.name}</strong>
        <button className="min-h-11 shrink-0 text-sm" onClick={discard}>
          Сбросить
        </button>
      </div>
      <progress
        className="h-2 w-full accent-accent"
        aria-label="Общий прогресс"
        max={total(run)}
        value={value / 1000}
      />
      <div className="timer-face text-center">
        <p className="text-sm text-muted">
          Этап {p.index + 1} / {run.plan.stages.length} · {running ? (p.rest ? 'Отдых' : 'Работа') : 'Пауза'}
        </p>
        <h1 className="max-w-full truncate text-2xl font-bold">{p.s.name}</h1>
        {p.interval && (
          <strong>
            Раунд {p.round} / {p.s.rounds}
          </strong>
        )}
        <span className="timer-digits tabular font-extrabold leading-none text-accent">
          {formatTime(p.left)}
        </span>
        <p className="text-sm">До конца занятия · {formatTime(Math.ceil(total(run) - value / 1000))}</p>
        {next && <p className="max-w-full truncate text-sm text-muted">Далее · {next.name}</p>}
      </div>
      {previous?.kind === 'amrap' && (
        <div className="mb-3">
          <p className="mb-1 truncate text-sm">Результат · {previous.name}</p>
          <ResultInput
            resultType="rounds_reps"
            result={run.results[previous.id] ?? {}}
            onChange={(v) => revise({ results: { ...run.results, [previous.id]: v } })}
          />
        </div>
      )}
      <div className="timer-controls">
        <button
          className={primary}
          onClick={() => {
            if (running) pause();
            else {
              initAudio();
              resume();
            }
          }}
        >
          {running ? 'Пауза' : 'Продолжить'}
        </button>
        <button
          className="min-h-12 w-full rounded-xl bg-surface text-sm font-bold disabled:opacity-40"
          disabled={!running}
          onClick={() => {
            advance();
            if (next) goBeep();
            else finalBeep();
          }}
        >
          {p.rest && p.s.kind === 'rest' ? 'Закончить отдых' : 'Завершить этап'}
        </button>
      </div>
    </main>
  );
}

function Review({ run, id }: { run: Run; id: string }) {
  const { revise, reset } = useTimer();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false);
  const passes = useMemberships();
  const pass = passes.find((m) => m.startDate <= run.date && m.expiryDate >= run.date);
  const blocks = run.plan.stages.flatMap((s, i) => {
    if (s.kind === 'rest') return [];
    const format: WodFormat =
      s.kind === 'amrap' ? 'AMRAP' : s.kind === 'emom' ? 'EMOM' : s.kind === 'fortime' ? 'ForTime' : 'Other';
    const seconds = run.actual[i];
    const result: Result =
      run.results[s.id] ??
      (format === 'AMRAP'
        ? {}
        : format === 'EMOM'
          ? { emomMinutes: seconds / 60 }
          : { timeSeconds: seconds });
    const valid =
      format === 'AMRAP'
        ? Number.isInteger(result.rounds) &&
          result.rounds! >= 0 &&
          Number.isInteger(result.reps ?? 0) &&
          (result.reps ?? 0) >= 0
        : (format === 'EMOM' ? result.emomMinutes : result.timeSeconds)! > 0;
    return [{ s, i, format, result, valid, confirmed: run.confirmed.includes(s.id) }];
  });
  const ready = blocks.every((b) => b.confirmed && b.valid);
  async function save() {
    if (!ready || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const rests = run.plan.stages.flatMap((s, i) =>
        s.kind === 'rest' ? [s.name + ' · ' + formatTime(run.actual[i])] : [],
      );
      await recordSession(
        {
          id: 'sequence:' + id,
          date: run.date,
          count: run.count,
          name: run.plan.name,
          blocks: blocks.map(({ s, i, format, result }, index) => ({
            ...blank({
              wodId: null,
              name: s.name,
              format,
              resultType: resultTypeForFormat(format),
              track: 'metcon',
              scaling: s.scaled ? 'scaled' : 'rx',
              setCount: 0,
            }),
            result,
            durationOnly: s.kind === 'warmup' || s.kind === 'tabata',
            notes: [
              stageNames[s.kind] + ' · план ' + describe(s),
              'Замер ' + formatTime(run.actual[i]),
              ...(index === 0 ? rests : []),
            ].join('\n'),
          })),
        },
        pass?.id ?? null,
        id,
      );
      reset();
      navigate(run.date === todayISO() ? '/' : '/history', { replace: true });
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Не удалось сохранить. Результаты остались в таймере.',
      );
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className={page}>
      <h1 className="text-2xl font-extrabold">Итоги занятия</h1>
      <p className="break-words font-bold text-accent">
        {run.plan.name} · {formatTime(total(run))}
      </p>
      <p className="text-sm text-muted">
        Проверьте каждый результат. Для AMRAP введите раунды и дополнительные повторы. Отдых останется в
        заметках первого блока.
      </p>
      {blocks.map(({ s, i, format, result, valid, confirmed }) => (
        <article key={s.id} className="space-y-3 rounded-2xl bg-surface p-3">
          <h2 className="break-words font-bold">
            {i + 1}. {s.name}
          </h2>
          <p className="text-sm text-muted">
            {stageNames[s.kind]} · {describe(s)} · замер {formatTime(run.actual[i])}
          </p>
          <ResultInput
            resultType={resultTypeForFormat(format)}
            result={result}
            onChange={(v) =>
              revise({
                results: { ...run.results, [s.id]: v },
                confirmed: run.confirmed.filter((k) => k !== s.id),
              })
            }
          />
          <button
            className={secondary + ' w-full disabled:opacity-40 ' + (confirmed ? 'text-accent' : '')}
            aria-pressed={confirmed}
            disabled={!valid || busy}
            onClick={() =>
              revise({
                confirmed: confirmed ? run.confirmed.filter((k) => k !== s.id) : [...run.confirmed, s.id],
              })
            }
          >
            {confirmed ? '✓ Подтверждено' : 'Подтвердить результат'}
          </button>
        </article>
      ))}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5"
          checked={run.count}
          onChange={(e) => revise({ count: e.target.checked })}
        />
        Засчитать одно посещение
      </label>
      {error && <p role="alert">{error}</p>}
      <button className={primary} disabled={busy || !ready} onClick={save}>
        Сохранить тренировку
      </button>
      <button disabled={busy} className={secondary + ' w-full'} onClick={discard}>
        Сбросить результаты
      </button>
    </main>
  );
}

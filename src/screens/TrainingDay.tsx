import {orderedSessions} from '../lib/blockOrder';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconChevronRight, IconClose } from '../components/Icons';
import { formatDate, formatResult } from '../lib/format';
import { describeMovements } from '../lib/movements';
import { variant } from '../lib/benchmarks';
import { nameOf, comparison, type Day } from '../lib/analytics';
import { WOD_FORMATS, type Wod, type Workout } from '../types';

function DayEntry({
  entry: w,
  wods,
  prior,
  year,
}: {
  entry: Workout;
  wods: Map<string, Wod>;
  prior: Workout[];
  year: number;
}) {
  const navigate = useNavigate();
  const wod = w.wodId ? wods.get(w.wodId) : undefined;
  const scale = w.scaling === 'rx' ? 'Rx' : 'Scaled';
  const result = formatResult(w.result, w.resultType);
  const description = wod?.description || describeMovements(w.movements ?? []);
  const attempts =
    wod && result !== '—'
      ? prior.filter(
          (p) =>
            p.wodId === w.wodId && variant(p) === variant(w) && formatResult(p.result, p.resultType) !== '—',
        )
      : [];
  return (
    <article className="rounded-2xl bg-surface p-4">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => navigate('/entry/' + w.id)}>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-xl font-bold">{nameOf(w, wods)}</h3>
          <p className="mt-1 text-xs text-muted">
            {WOD_FORMATS.find((f) => f.value === w.format)?.label} · {scale}
            {w.rpe != null && ' · RPE ' + w.rpe}
          </p>
        </div>
        <strong className="tabular max-w-[45%] text-right text-xl">
          {result === '—' ? 'Без результата' : result}
        </strong>
        <IconChevronRight size={16} className="shrink-0 text-muted" />
      </button>
      {description && <p className="mt-3 break-words text-sm text-muted">{description}</p>}
      {w.sets?.length && (
        <p className="mt-2 text-sm">{w.sets.map((s) => s.weightKg + ' кг × ' + s.reps).join(' · ')}</p>
      )}
      {w.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{w.notes}</p>}
      {wod && (
        <>
          {result !== '—' && (
            <section className="mt-4 border-t border-white/10 pt-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-muted">
                {year} год · {scale}
              </h4>
              {!attempts.length && (
                <p className="mt-2 text-sm text-muted">Нет попыток {scale} с результатом в этом формате.</p>
              )}
              {attempts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => navigate('/entry/' + p.id)}
                  className="flex min-h-12 w-full items-center gap-2 py-2 text-left"
                >
                  <div className="flex-1 text-sm">
                    {formatDate(p.date)}
                    <span className="block text-xs font-semibold text-accent">{comparison(w, p)}</span>
                  </div>
                  <strong className="tabular text-lg">{formatResult(p.result, p.resultType)}</strong>
                  <IconChevronRight size={16} className="text-muted" />
                </button>
              ))}
            </section>
          )}
          <button
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl bg-surface-2 text-sm font-bold"
            onClick={() => navigate('/wod/' + encodeURIComponent(wod.id) + '?series=' + variant(w))}
          >
            Все попытки <IconChevronRight size={15} />
          </button>
        </>
      )}
      {!w.parentWorkoutId && (
        <button
          className="mt-2 min-h-11 w-full text-sm font-bold text-accent"
          onClick={() => navigate('/session?from=' + encodeURIComponent(w.id))}
        >
          Повторить целиком
        </button>
      )}
    </article>
  );
}

export function TrainingDay({
  date,
  day,
  wods,
  workouts,
  close,
}: {
  date: string;
  day: Day;
  wods: Map<string, Wod>;
  workouts: Workout[];
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  const year = Number(date.slice(0, 4)) - 1;
  const prior = workouts
    .filter((w) => w.date.startsWith(year + '-'))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <dialog
      ref={ref}
      aria-labelledby="day-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto max-h-[90dvh] w-full max-w-lg overscroll-contain rounded-t-3xl bg-board text-chalk backdrop:bg-black/55"
    >
      <div className="sticky top-0 flex items-center justify-between bg-board px-4 py-2">
        <h2 id="day-heading" className="text-xl">
          {new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </h2>
        <button
          aria-label="Закрыть день"
          onClick={close}
          className="grid size-11 place-items-center rounded-full bg-surface"
        >
          <IconClose size={20} />
        </button>
      </div>
      <div className="flex flex-col gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">
        {orderedSessions(day.entries).map((w) => (
          <DayEntry key={w.id} entry={w} wods={wods} prior={prior} year={year} />
        ))}
        {day.visits.map((v) => (
          <div key={v.id} className="rounded-2xl bg-surface p-4">
            <h3 className="font-bold">Посещение без WOD</h3>
            {v.note && <p className="mt-1 break-words text-sm">{v.note}</p>}
          </div>
        ))}
      </div>
    </dialog>
  );
}

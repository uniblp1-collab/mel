import { useNavigate } from 'react-router-dom';
import type { Workout } from '../types';
import { formatResult, formatDate } from '../lib/format';
import { IconBolt } from './Icons';

const trackColor: Record<Workout['track'], string> = {
  metcon: 'var(--color-track-metcon)',
  strength: 'var(--color-track-strength)',
  gymnastics: 'var(--color-track-gymnastics)',
  custom: 'var(--color-track-custom)',
};

interface Props {
  workout: Workout;
  wodName: string;
  showDate?: boolean | 'year';
}

export function WorkoutCard({ workout, wodName, showDate }: Props) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate(`/entry/${workout.id}`)}
      className="flex w-full items-stretch overflow-hidden rounded-2xl bg-surface text-left active:opacity-80"
    >
      <div className="w-1.5 shrink-0" style={{ background: trackColor[workout.track] }} />
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-[15px] font-semibold text-chalk">{wodName}</span>
            {workout.isPR && <IconBolt size={14} className="shrink-0 text-accent" />}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted">
            {showDate && <span>{formatDate(workout.date)}{showDate === 'year' && ' ' + workout.date.slice(0,4)}</span>}
            <span className="uppercase">{workout.scaling === 'rx' ? 'Rx' : 'Scaled'}</span>
            {workout.parentWorkoutId && <span>Блок</span>}
            {workout.sets?.length ? <span>Подходов · {workout.sets.length}</span> : workout.plannedSets ? <span>План · {workout.plannedSets} подх.</span> : null}
            {workout.rpe != null && <span>RPE {workout.rpe}</span>}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className={`tabular text-[20px] font-bold ${workout.isPR ? 'text-accent' : 'text-chalk'}`}>
            {formatResult(workout.result, workout.resultType)==='—'?'Без результата':formatResult(workout.result, workout.resultType)}
          </div>
          {workout.isPR && workout.prDeltaLabel && (
            <div className="text-[11px] font-semibold text-accent">{workout.prDeltaLabel}</div>
          )}
        </div>
      </div>
    </button>
  );
}

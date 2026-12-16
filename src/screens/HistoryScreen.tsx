import { orderedSessions } from '../lib/blockOrder';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWods, useWorkouts } from '../lib/hooks';
import { WorkoutCard } from '../components/WorkoutCard';
import { EmptyState } from '../components/EmptyState';
import { IconPlus, IconSearch } from '../components/Icons';
import type { Scaling } from '../types';

export function HistoryScreen() {
  const navigate = useNavigate();
  const workouts = useWorkouts();
  const wods = useWods();
  const [query, setQuery] = useState('');
  const [scalingFilter, setScalingFilter] = useState<Scaling | 'all'>('all');

  const wodMap = useMemo(() => new Map((wods ?? []).map((w) => [w.id, w])), [wods]);

  const sessionNames = useMemo(() => new Map(workouts.map((w) => [w.id, w.sessionName])), [workouts]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (workouts ?? []).filter((w) => {
      if (scalingFilter !== 'all' && w.scaling !== scalingFilter) return false;
      if (!q) return true;
      const name = w.wodId ? (wodMap.get(w.wodId)?.name ?? '') : (w.customName ?? '');
      return (
        sessionNames
          .get(w.parentWorkoutId ?? w.id)
          ?.toLowerCase()
          .includes(q) ||
        name.toLowerCase().includes(q) ||
        w.notes.toLowerCase().includes(q)
      );
    });
  }, [workouts, wodMap, query, scalingFilter, sessionNames]);

  function nameFor(w: NonNullable<typeof workouts>[number]) {
    if (w.wodId) return wodMap.get(w.wodId)?.name ?? 'Комплекс';
    return w.customName || 'Свой комплекс';
  }

  return (
    <div className="px-4 pb-6 pt-2">
      <div className="mb-3 flex items-center gap-2 rounded-xl bg-surface px-3.5 py-2.5">
        <IconSearch size={18} className="text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по названию или заметке"
          className="flex-1 bg-transparent text-[14px] text-chalk outline-none placeholder:text-muted"
        />
      </div>

      <div className="mb-4 flex gap-2">
        {(['all', 'rx', 'scaled'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScalingFilter(s)}
            className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold uppercase ${
              scalingFilter === s ? 'bg-accent text-board' : 'bg-surface text-muted'
            }`}
          >
            {s === 'all' ? 'Все' : s === 'rx' ? 'Rx' : 'Scaled'}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2.5">
        {filtered.length === 0 ? (
          query.trim() || scalingFilter !== 'all' ? (
            <EmptyState
              title="Ничего не найдено"
              description="Измените запрос или фильтр."
              action={
                <button
                  className="min-h-11 font-bold text-accent"
                  onClick={() => {
                    setQuery('');
                    setScalingFilter('all');
                  }}
                >
                  Сбросить поиск
                </button>
              }
            />
          ) : (
            <EmptyState
              title="Записей нет"
              description="Здесь появится история всех тренировок. Начните с первой записи."
              action={
                <button
                  onClick={() => navigate('/log')}
                  className="mt-1 flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-[14px] font-bold text-board"
                >
                  <IconPlus size={16} strokeWidth={2.6} />
                  Записать
                </button>
              }
            />
          )
        ) : (
          orderedSessions(filtered).map((w, i, all) => (
            <div key={w.id} className="rounded-2xl bg-surface">
              {(i === 0 || (all[i - 1].parentWorkoutId ?? all[i - 1].id) !== (w.parentWorkoutId ?? w.id)) &&
                sessionNames.get(w.parentWorkoutId ?? w.id) && (
                  <h3 className="break-words px-4 pt-3 text-sm font-bold text-accent">
                    {sessionNames.get(w.parentWorkoutId ?? w.id)}
                  </h3>
                )}
              <WorkoutCard workout={w} wodName={nameFor(w)} showDate="year" />
              <div className="grid grid-cols-2 border-t border-white/10 text-xs font-bold">
                <button
                  className="min-h-11 text-accent"
                  onClick={() => navigate('/session?from=' + encodeURIComponent(w.parentWorkoutId ?? w.id))}
                >
                  Повторить целиком
                </button>
                <button
                  className="min-h-11"
                  onClick={() =>
                    navigate('/session?edit=1&from=' + encodeURIComponent(w.parentWorkoutId ?? w.id))
                  }
                >
                  В шаблоны
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

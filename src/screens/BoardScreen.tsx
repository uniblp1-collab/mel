import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWods, useWorkouts } from '../lib/hooks';
import { todayISO } from '../lib/format';
import type { Workout } from '../types';
import { WorkoutCard } from '../components/WorkoutCard';
import { EmptyState } from '../components/EmptyState';
import { IconPlus } from '../components/Icons';

const WEEKDAYS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];

function isoDaysAgo(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function BoardScreen() {
  const navigate = useNavigate();
  const workouts = useWorkouts();
  const wods = useWods();
  const today = todayISO();
  const [selected, setSelected] = useState(today);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Текущая дата минус 7 (прошлая неделя) до +6 (следующая неделя) — двухнедельная полоса
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => isoDaysAgo(i - 7)), []);

  const wodMap = useMemo(() => new Map((wods ?? []).map((w) => [w.id, w])), [wods]);

  const workoutsByDate = useMemo(() => {
    const map = new Map<string, Workout[]>();
    for (const w of workouts ?? []) {
      const arr = map.get(w.date) ?? [];
      arr.push(w);
      map.set(w.date, arr);
    }
    return map;
  }, [workouts]);

  const dayWorkouts = workoutsByDate.get(selected) ?? [];

  useEffect(() => {
    const el = scrollerRef.current?.querySelector('[data-today="true"]');
    el?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, []);

  function nameFor(w: Workout) {
    if (w.wodId) return wodMap.get(w.wodId)?.name ?? w.customName ?? 'Комплекс';
    return w.customName || 'Свой комплекс';
  }

  return (
    <div className="px-5 pb-6 pt-1">
      <div ref={scrollerRef} className="-mx-4 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-4 pb-1">
        {days.map((date) => {
          const dow = (new Date(date + 'T00:00:00').getDay() + 6) % 7;
          const dayList = workoutsByDate.get(date) ?? [];
          const hasPR = dayList.some((w) => w.isPR);
          const hasLog = dayList.length > 0;
          const isToday = date === today;
          const isSelected = date === selected;
          return (
            <button
              key={date}
              data-today={isToday}
              onClick={() => setSelected(date)}
              className={`flex w-11 shrink-0 snap-start flex-col items-center gap-1 rounded-xl py-2 transition-colors ${
                isSelected ? 'bg-accent text-board' : 'text-chalk'
              }`}
            >
              <span className={`text-[10px] font-semibold uppercase ${isSelected ? 'text-[#383c25]' : 'text-muted'}`}>
                {WEEKDAYS[dow]}
              </span>
              <span className={`text-[17px] font-extrabold ${isToday && !isSelected ? 'text-accent' : ''}`}>
                {Number(date.slice(8, 10))}
              </span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  hasPR
                    ? isSelected
                      ? 'bg-board'
                      : 'bg-accent'
                    : hasLog
                      ? isSelected
                        ? 'bg-board/60'
                        : 'bg-chalk/60'
                      : 'bg-transparent ring-1 ring-inset ' + (isSelected ? 'ring-black/30' : 'ring-white/20')
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[17px] font-extrabold text-chalk">
          {selected === today ? 'Сегодня, ' + new Intl.DateTimeFormat('ru', {day:'numeric', month:'short'}).format(new Date(selected+'T00:00:00')) : selected}
        </h2>
      </div>

      <div className="mt-3 flex flex-col gap-2.5">
        {dayWorkouts.length === 0 ? (
          <EmptyState
            title="Пока пусто"
            description="Запишите результат тренировки — это займёт меньше 20 секунд."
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
        ) : (
          dayWorkouts.map((w) => <WorkoutCard key={w.id} workout={w} wodName={nameFor(w)} />)
        )}
      </div>
    </div>
  );
}

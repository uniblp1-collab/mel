import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/db';
import type { Workout, Wod } from '../types';
import { formatResult } from '../lib/format';
import { IconBolt } from '../components/Icons';

export function PRCelebrationScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [wod, setWod] = useState<Wod | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const w = await db.workouts.get(id);
      if (!w) {
        navigate('/', { replace: true });
        return;
      }
      setWorkout(w);
      if (w.wodId) setWod((await db.wods.get(w.wodId)) ?? null);
    })();
  }, [id, navigate]);

  if (!workout) return null;

  const name = wod?.name ?? workout.customName ?? 'Комплекс';

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-accent/15 ring-1 ring-accent/30">
        <IconBolt size={44} className="text-accent" />
      </div>
      <div>
        <p className="text-[13px] font-bold uppercase tracking-[0.2em] text-accent">{workout.prDeltaLabel==='Первый результат'?'Первая попытка':'Рекорд'}</p>
        <h1 className="mt-2 text-[26px] font-extrabold text-chalk">{name}</h1>
        <p className="tabular mt-3 text-[44px] font-extrabold text-chalk">
          {formatResult(workout.result, workout.resultType)}
        </p>
        {workout.prDeltaLabel && <p className="mt-1 text-[15px] font-semibold text-accent">{workout.prDeltaLabel}</p>}
      </div>
      <button
        onClick={() => navigate('/', { replace: true })}
        className="mt-4 w-full max-w-xs rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board"
      >
        Взял
      </button>
    </div>
  );
}

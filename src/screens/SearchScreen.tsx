import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMovements, useWods, useWorkouts } from '../lib/hooks';
import { IconClose, IconSearch } from '../components/Icons';

export function SearchScreen() {
  const navigate = useNavigate();
  const wods = useWods();
  const movements = useMovements();
  const workouts = useWorkouts();
  const [query, setQuery] = useState(()=>sessionStorage.getItem('45rep-search')??'');

  const q = query.trim().toLowerCase();

const customResults = useMemo(() => q ? workouts.filter(w => !w.wodId && (w.customName ?? '').toLowerCase().includes(q)) : [], [workouts, q]);
  const wodResults = useMemo(() => {
    if (!q) return [];


  return (wods ?? []).filter((w) => w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q));
  }, [wods, q]);

  const movementResults = useMemo(() => {
    if (!q) return [];
    return (movements ?? []).filter((m) => m.nameRu.toLowerCase().includes(q) || m.nameEn.toLowerCase().includes(q));
  }, [movements, q]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-board">
      <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+14px)] pb-3">
        <div className="flex flex-1 items-center gap-2 rounded-xl bg-surface px-3.5 py-2.5">
          <IconSearch size={18} className="text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {setQuery(e.target.value);sessionStorage.setItem('45rep-search',e.target.value);}}
            aria-label="Поиск по комплексам, записям и движениям" placeholder="Комплексы, записи, движения..."
            className="flex-1 bg-transparent text-[15px] text-chalk outline-none placeholder:text-muted"
          />
        </div>
        <button aria-label="Закрыть поиск" onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back p-1 text-muted">
          <IconClose size={22} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {q && wodResults.length === 0 && movementResults.length === 0 && customResults.length === 0 && (
          <p className="mt-8 text-center text-[13px] text-muted">Ничего не найдено</p>
        )}

        {wodResults.length > 0 && (
          <div className="mb-6">
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Комплексы</h3>
            <div className="flex flex-col gap-1.5">
              {wodResults.map((w) => (
                <button
                  key={w.id}
                  onClick={() => navigate(`/wod/${w.id}`)}
                  className="rounded-xl bg-surface px-4 py-3 text-left"
                >
                  <p className="text-[14px] font-semibold text-chalk">{w.name}</p>
                  <p className="mt-0.5 line-clamp-1 text-[12px] text-muted">{w.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {customResults.length > 0 && (
          <div className="mb-6">
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Свои комплексы · журнал</h3>
            <div className="flex flex-col gap-1.5">{customResults.map(w => <button key={w.id} onClick={() => navigate('/entry/'+w.id)} className="rounded-xl bg-surface px-4 py-3 text-left"><p className="text-[14px] font-semibold text-chalk">{w.customName}</p><p className="text-[12px] text-muted">{w.date} · {w.scaling === 'rx' ? 'Rx' : 'Scaled'}</p></button>)}</div>
          </div>
        )}
        {movementResults.length > 0 && (
          <div>
            <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Движения</h3>
            <div className="flex flex-col gap-1.5">
              {movementResults.map((m) => (
                <div key={m.id} className="rounded-xl bg-surface px-4 py-3">
                  <p className="text-[14px] font-semibold text-chalk">{m.nameRu}</p>
                  <p className="text-[12px] text-muted">{m.nameEn}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

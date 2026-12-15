import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMovements } from '../lib/hooks';
import { IconChevronLeft, IconSearch } from '../components/Icons';
import type { MovementCategory } from '../types';

const CATEGORY_LABEL: Record<MovementCategory, string> = {
  gymnastics: 'Гимнастика',
  weightlifting: 'Тяжёлая атлетика',
  monostructural: 'Монострукт.',
};

export function MovementsScreen() {
  const navigate = useNavigate();
  const movements = useMovements();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return movements ?? [];
    return (movements ?? []).filter(
      (m) => m.nameRu.toLowerCase().includes(q) || m.nameEn.toLowerCase().includes(q),
    );
  }, [movements, query]);

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button onClick={() => {if(window.history.state?.idx>0)navigate(-1);else navigate('/');}} className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted">
        <IconChevronLeft size={16} />
        Назад
      </button>
      <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Библиотека движений</h1>

      <div className="mb-4 flex items-center gap-2 rounded-xl bg-surface px-3.5 py-2.5">
        <IconSearch size={18} className="text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск движения"
          className="flex-1 bg-transparent text-[14px] text-chalk outline-none placeholder:text-muted"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        {filtered.map((m) => (
          <div key={m.id} className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
            <div>
              <p className="text-[14px] font-semibold text-chalk">{m.nameRu}</p>
              <p className="text-[12px] text-muted">{m.nameEn}</p>
            </div>
            <span className="text-[11px] font-medium text-muted">{CATEGORY_LABEL[m.category]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

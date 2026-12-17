import { catalog, equipment, exercise } from '../lib/catalog';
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

  const [kit, setKit] = useState('');
  const [group, setGroup] = useState('');
  const filtered = useMemo(() => {
    const all = [
      ...catalog,
      ...movements
        .filter((m) => !catalog.some((c) => 'mv-' + c.id === m.id))
        .map((m) => ({
          ...m,
          kit: 'Не указано',
          group: CATEGORY_LABEL[m.category],
          alternative: '',
          amount: 0,
          unit: 'reps',
        })),
    ];
    return all
      .filter(
        (m) =>
          (!group || m.group === group) &&
          (!kit || (m.kit || 'Свой вес') === kit) &&
          [m.nameRu, m.nameEn, m.group, m.kit].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
      )
      .sort((a, b) => a.nameRu.localeCompare(b.nameRu, 'ru'));
  }, [movements, query, kit, group]);

  return (
    <div className="px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button
        onClick={() => {
          if (window.history.state?.idx > 0) navigate(-1);
          else navigate('/');
        }}
        className="screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted"
      >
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

      <div className="mb-3 grid grid-cols-2 gap-2">
        <select
          aria-label="Группа движений"
          className="min-h-11 min-w-0 rounded-xl bg-surface px-2 text-sm"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
        >
          <option value="">Все группы</option>
          {[...new Set(catalog.map((m) => m.group))].map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select
          aria-label="Оборудование"
          className="min-h-11 min-w-0 rounded-xl bg-surface px-2 text-sm"
          value={kit}
          onChange={(e) => setKit(e.target.value)}
        >
          <option value="">Любой инвентарь</option>
          {['Свой вес', ...equipment].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <p className="mb-3 text-xs text-muted">Движений · {filtered.length}</p>
      <div className="flex flex-col gap-1.5">
        {filtered.map((m) => (
          <details key={m.id} className="rounded-xl bg-surface px-4 py-3">
            <summary className="font-semibold">
              <span>{m.nameRu}</span>
              <p className="mt-1 text-xs text-muted">
                {m.nameEn} · {m.group} · {m.kit || 'Свой вес'}
              </p>
            </summary>
            {m.alternative && <p className="mt-3 text-sm">Замена · {exercise(m.alternative).nameRu}</p>}
            {m.amount > 0 && (
              <button
                className="min-h-11 text-sm font-bold text-accent"
                onClick={() => navigate('/generator?move=' + m.id)}
              >
                Собрать тренировку с движением →
              </button>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}

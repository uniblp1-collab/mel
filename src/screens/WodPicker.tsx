import { useMemo, useState } from 'react';
import type { Wod, WodFormat } from '../types';
import { IconSearch, IconStar } from '../components/Icons';

interface Template {
  label: string;
  format: WodFormat;
  buildName: (n: string) => string;
}

const TEMPLATES: Template[] = [
  { label: '21-15-9', format: 'ForTime', buildName: () => '21-15-9' },
  { label: 'AMRAP N мин', format: 'AMRAP', buildName: (n) => `AMRAP ${n || 'N'} мин` },
  { label: 'EMOM N мин', format: 'EMOM', buildName: (n) => `EMOM ${n || 'N'} мин` },
  { label: 'N раундов на время', format: 'RFT', buildName: (n) => `${n || 'N'} раундов на время` },
  { label: 'Every N мин, M сетов', format: 'EMOM', buildName: (n) => `E${n || 'N'}MOM × M` },
];

interface Props {
  wods: Wod[];
  favorites: string[];
  onPick: (wod: Wod) => void;
  onCustom: (name: string, format: WodFormat) => void;
  onClose: () => void;
}

const CATEGORY_LABEL: Record<Wod['category'], string> = {
  girls: 'The Girls',
  hero: 'Hero WODs',
  open: 'The Open',
  custom: 'Мои комплексы',
};

export function WodPicker({ wods, favorites, onPick, onCustom, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [templateN, setTemplateN] = useState('');

  const favWods = useMemo(() => wods.filter((w) => favorites.includes(w.id)), [wods, favorites]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return wods;
    return wods.filter((w) => w.name.toLowerCase().includes(q) || w.description.toLowerCase().includes(q));
  }, [wods, query]);

  const grouped = useMemo(() => {
    const groups: Record<Wod['category'], Wod[]> = { girls: [], hero: [], open: [], custom: [] };
    for (const w of filtered) groups[w.category].push(w);
    return groups;
  }, [filtered]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-board">
      <div className="flex items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+14px)] pb-3">
        <div className="flex flex-1 items-center gap-2 rounded-xl bg-surface px-3.5 py-2.5">
          <IconSearch size={18} className="text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Комплекс..."
            className="flex-1 bg-transparent text-[15px] text-chalk outline-none placeholder:text-muted"
          />
        </div>
        <button onClick={onClose} className="text-[14px] font-semibold text-muted">
          Отмена
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {!query && (
          <>
            <button
              onClick={() => onCustom('', 'ForTime')}
              className="mb-5 w-full rounded-2xl border border-dashed border-white/15 px-4 py-3.5 text-left text-[14px] font-semibold text-chalk"
            >
              + Свой комплекс
            </button>

            <div className="mb-6">
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                Быстрые шаблоны
              </h3>
              <div className="flex flex-wrap gap-2">
                {TEMPLATES.map((t) => (
                  <button
                    key={t.label}
                    onClick={() => onCustom(t.buildName(templateN), t.format)}
                    className="rounded-full bg-surface px-3.5 py-2 text-[13px] font-medium text-chalk"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <input
                value={templateN}
                onChange={(e) => setTemplateN(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="N (минуты/раунды)"
                inputMode="numeric"
                className="mt-2 w-40 rounded-lg bg-surface px-3 py-2 text-[13px] text-chalk outline-none placeholder:text-muted"
              />
            </div>

            {favWods.length > 0 && (
              <div className="mb-6">
                <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">
                  <IconStar size={12} className="text-accent" /> Избранное
                </h3>
                <div className="flex flex-col gap-1.5">
                  {favWods.map((w) => (
                    <WodRow key={w.id} wod={w} onPick={onPick} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {(['girls', 'hero', 'custom', 'open'] as const).map(
          (cat) =>
            grouped[cat].length > 0 && (
              <div key={cat} className="mb-6">
                <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                  {CATEGORY_LABEL[cat]}
                </h3>
                <div className="flex flex-col gap-1.5">
                  {grouped[cat].map((w) => (
                    <WodRow key={w.id} wod={w} onPick={onPick} />
                  ))}
                </div>
              </div>
            ),
        )}
      </div>
    </div>
  );
}

function WodRow({ wod, onPick }: { wod: Wod; onPick: (w: Wod) => void }) {
  return (
    <button
      onClick={() => onPick(wod)}
      className="flex flex-col items-start rounded-xl bg-surface px-4 py-3 text-left active:opacity-80"
    >
      <span className="text-[15px] font-semibold text-chalk">{wod.name}</span>
      <span className="mt-0.5 line-clamp-1 text-[12px] text-muted">{wod.description}</span>
    </button>
  );
}


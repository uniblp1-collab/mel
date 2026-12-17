import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { catalog, equipment, exercise, prescription, type Line, type Generated } from '../lib/catalog';
import { useWod, useWorkouts } from '../lib/hooks';
import { todayISO } from '../lib/format';
import { daysSince } from '../lib/benchmarks';
import type { Wod } from '../types';
const field = 'w-full min-w-0 min-h-11 rounded-xl bg-board px-2 text-sm text-chalk';
const button = 'min-h-12 w-full rounded-xl bg-accent px-3 font-bold text-board disabled:opacity-40';
const box = 'space-y-3 rounded-2xl bg-surface p-4';
export function GeneratorScreen() {
  const [params] = useSearchParams();
  const id = params.get('wod'),
    wod = useWod(id);
  const navigate = useNavigate();
  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 pb-16 pt-[calc(env(safe-area-inset-top)+14px)]">
      <button
        className="text-sm font-bold text-muted"
        onClick={() => (window.history.state?.idx ? navigate(-1) : navigate('/'))}
      >
        ‹ Назад
      </button>
      <h1 className="text-2xl font-extrabold">{id ? 'Адаптация WOD' : 'Тренировка на сегодня'}</h1>
      {id && !wod ? (
        <p>Загрузка комплекса…</p>
      ) : (
        <Builder key={params.toString()} wod={wod} first={params.get('move')} />
      )}
    </main>
  );
}
function Builder({ wod, first }: { wod?: Wod; first: string | null }) {
  const base = wod && prescription(wod);
  const history = useWorkouts();
  const navigate = useNavigate();
  const initial = catalog.find((m) => m.id === first);
  const [kit, setKit] = useState<string[]>(initial?.kit ? [initial.kit] : []);
  const [omit, setOmit] = useState('');
  const [mode, setMode] = useState<'AMRAP' | 'EMOM'>('AMRAP');
  const [minutes, setMinutes] = useState(12);
  const [scale, setScale] = useState(base ? 75 : 100);
  const [lines, setLines] = useState<Line[]>(base?.lines ?? []);
  const [focus, setFocus] = useState(initial?.id ?? '');
  const pool = catalog.filter((m) => base || ((!m.kit || kit.includes(m.kit)) && m.id !== omit));
  const today = todayISO();
  function generate() {
    const recent = new Set(
      history
        .filter((w) => daysSince(w.date, today) >= 0 && daysSince(w.date, today) < 7)
        .flatMap((w) =>
          w.movements?.length
            ? w.movements.map((m) => m.movementId)
            : w.wodId
              ? (prescription({ id: w.wodId })?.lines.map((l) => 'mv-' + l.id) ?? [])
              : [],
        ),
    );
    const choices = pool
      .map((m) => ({ m, score: Math.random() + (recent.has('mv-' + m.id) ? 2 : 0) }))
      .sort((a, b) => a.score - b.score);
    const chosen = pool.filter((m) => m.id === focus);
    for (const { m } of choices)
      if (chosen.length < 3 && !chosen.some((x) => x.group === m.group)) chosen.push(m);
    setLines(chosen.map((m) => ({ id: m.id, amount: m.amount })));
  }
  function change(i: number, id: string) {
    if (lines[i].id === focus) setFocus(id);
    const m = exercise(id);
    setLines(
      lines.map((l, j) =>
        i !== j ? l : { id, amount: base && m.unit === exercise(l.id).unit ? l.amount : m.amount },
      ),
    );
  }
  const scaled = (n: number) => (n ? Math.max(1, Math.round((n * scale) / 100)) : 0);
  const ladder =
    base && /^\d+-/.test(base.label)
      ? base.label
          .split('-')
          .map((x) => scaled(Number(x)))
          .join('–')
      : '';
  const title = base
    ? (ladder || base.label) + (base.minutes ? ' · ' + base.minutes + ' мин' : '')
    : mode + ' · ' + minutes + ' мин';
  const rule =
    !base && mode === 'EMOM'
      ? 'Каждую минуту следующее движение по кругу'
      : ladder
        ? 'Повторы каждого движения по раундам'
        : base?.label === 'EMOM'
          ? 'Все движения каждую минуту'
          : 'Выполняйте по порядку';
  const rows = lines.map((l) => {
    const m = exercise(l.id),
      amount = scaled(l.amount);
    const volume = ladder || (!amount ? 'макс.' : amount + (m.unit === 'm' ? ' м' : ' повт.'));
    return { m, amount, volume };
  });
  function log() {
    const plan: Generated = {
      name:
        (wod ? wod.name + ' · адаптация' : 'Мой WOD') +
        ' · ' +
        title +
        ' · ' +
        scale +
        '% · ' +
        lines.map((l) => exercise(l.id).nameRu).join(' / '),
      format: wod?.format ?? mode,
      notes: [title, rule, ...rows.map(({ m, volume }) => m.nameRu + ' × ' + volume)].join('\n'),
      movements: rows.map(({ m, amount }) => ({
        movementId: 'mv-' + m.id,
        nameEn: m.nameEn,
        nameRu: m.nameRu,
        amount: ladder || !amount ? undefined : amount,
        unit: m.unit,
      })),
    };
    navigate('/log', { state: { generated: plan } });
  }
  return (
    <>
      {base ? (
        <section className={box}>
          <h2 className="font-bold">{wod?.name} · оригинал</h2>
          <p className="text-sm text-muted">{wod?.description}</p>
        </section>
      ) : (
        <section className={box}>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Режим генератора"
              className={field}
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option>AMRAP</option>
              <option>EMOM</option>
            </select>
            <select
              aria-label="Минуты"
              className={field}
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            >
              {[6, 9, 12, 15, 18, 21, 24, 30].map((n) => (
                <option key={n} value={n}>
                  {n} мин
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm font-bold">Доступный инвентарь</p>
          <div className="flex flex-wrap gap-1">
            {equipment.map((k) => (
              <button
                key={k}
                aria-pressed={kit.includes(k)}
                className={
                  'min-h-11 rounded-xl px-3 text-sm ' +
                  (kit.includes(k) ? 'bg-accent text-board' : 'bg-board')
                }
                onClick={() => {
                  setKit(kit.includes(k) ? kit.filter((x) => x !== k) : [...kit, k]);
                  if (exercise(focus)?.kit === k) setFocus('');
                  setLines([]);
                }}
              >
                {k}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            Без выбора доступны движения с собственным весом. Предпочтение получают движения из разных групп,
            которых не было в журнале за неделю.
          </p>
          <select
            className={field}
            aria-label="Включить движение"
            value={focus}
            onChange={(e) => {
              setFocus(e.target.value);
              setLines([]);
            }}
          >
            <option value="">Любое движение</option>
            {pool.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nameRu}
              </option>
            ))}
          </select>
          <select
            className={field}
            aria-label="Исключить движение"
            value={omit}
            onChange={(e) => {
              setOmit(e.target.value);
              setLines([]);
            }}
          >
            <option value="">Без исключений</option>
            {catalog
              .filter((m) => m.id !== focus)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nameRu}
                </option>
              ))}
          </select>
          <button className={button} onClick={generate}>
            {lines.length ? 'Другой вариант' : 'Собрать тренировку'}
          </button>
        </section>
      )}
      {!!lines.length && (
        <section className={box}>
          <p className="text-xs font-bold uppercase tracking-widest text-accent">
            Scaled · {wod?.name ?? 'Сегодня'}
          </p>
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <p className="text-sm">{rule}</p>
          <p className="text-xs text-muted">Объём повторов и дистанций · вес задаётся отдельно в журнале</p>
          <div className="flex gap-2">
            {[50, 75, 100].map((n) => (
              <button
                key={n}
                aria-pressed={scale === n}
                className={
                  'min-h-11 flex-1 rounded-xl font-bold ' +
                  (scale === n ? 'bg-accent text-board' : 'bg-board')
                }
                onClick={() => setScale(n)}
              >
                {n}%
              </button>
            ))}
          </div>
          {rows.map(({ m, volume }, i) => {
            const alternatives = pool.filter(
              (x) => (!ladder || x.unit === 'reps') && (x.id === m.id || !lines.some((l) => l.id === x.id)),
            );
            const alt = alternatives.find((x) => x.id === m.alternative);
            return (
              <div key={i} className="space-y-2 border-t border-muted/20 pt-3">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="text-muted">
                    {i + 1} · {m.kit || 'Свой вес'}
                  </span>
                  <b>{volume}</b>
                </div>
                <select
                  className={field}
                  aria-label={'Движение ' + (i + 1)}
                  value={m.id}
                  onChange={(e) => change(i, e.target.value)}
                >
                  {alternatives.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.nameRu}
                    </option>
                  ))}
                </select>
                {alt && (
                  <button
                    className="min-h-11 text-left text-sm font-bold text-accent"
                    onClick={() => change(i, alt.id)}
                  >
                    Замена → {alt.nameRu}
                  </button>
                )}
              </div>
            );
          })}
          <button className={button} onClick={log}>
            Перенести в журнал
          </button>
          <p className="text-xs text-muted">
            Отдельная запись Scaled. Рекорды исходного WOD сохранятся. Посещение зачтётся после сохранения
            результата.
          </p>
        </section>
      )}
      <button className="min-h-11 w-full font-bold text-accent" onClick={() => navigate('/movements')}>
        Библиотека движений →
      </button>
    </>
  );
}

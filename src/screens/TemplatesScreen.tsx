import { priorStrength } from '../lib/strength';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useWods, useMemberships, useWorkouts } from '../lib/hooks';
import {
  asTemplate,
  blank,
  changeTemplate,
  loadSession,
  recordSession,
  sessionDrafts,
  type BlockInput,
  type SessionForm,
} from '../lib/templates';
import { WOD_FORMATS, resultTypeForFormat, type TemplateBlock } from '../types';
import { todayISO } from '../lib/format';
import { describeMovements } from '../lib/movements';
import { ResultInput } from '../components/ResultInput';
import { FirstSet, StrengthSets } from '../components/StrengthSets';
import { WodPicker } from './WodPicker';
import { IconChevronLeft } from '../components/Icons';

const primary = 'w-full rounded-xl bg-accent px-3 py-3 text-sm font-bold text-board';
const secondary = 'rounded-xl bg-surface-2 px-3 min-h-11 text-sm font-semibold';
const input = 'min-w-0 w-full rounded-xl bg-surface-2 p-3 text-base';
function Back() {
  const navigate = useNavigate();
  return (
    <button
      className="screen-back flex items-center gap-1 text-sm text-muted"
      onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))}
    >
      <IconChevronLeft size={16} />
      Назад
    </button>
  );
}
export function TemplatesScreen() {
  const plans = useLiveQuery(async () => (await db.settings.get('main'))?.sessionTemplates ?? [], []);
  const navigate = useNavigate();
  const [error, setError] = useState('');
  return (
    <main className="space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
      <Back />
      <h1 className="text-2xl">Шаблоны тренировок</h1>
      <button className={primary} onClick={() => navigate('/session?edit=1')}>
        Создать шаблон
      </button>
      {error && <p role="alert">{error}</p>}
      {plans?.length === 0 && (
        <p className="text-sm text-muted">
          Соберите занятие по блокам или откройте тренировку в истории и сохраните её как шаблон.
        </p>
      )}
      {plans?.map((t) => {
        const url = '/session?template=' + encodeURIComponent(t.id);
        return (
          <article key={t.id} className="space-y-3 rounded-2xl bg-surface p-4">
            <h2 className="break-words text-lg">{t.name}</h2>
            <ol className="space-y-1 text-sm text-muted">
              {t.blocks.map((b, i) => (
                <li className="break-words" key={i}>
                  {i + 1}. {b.name} · {b.scaling === 'rx' ? 'Rx' : 'Scaled'}
                  {b.setCount > 0 && ' · подходов ' + b.setCount}
                </li>
              ))}
            </ol>
            <button className={primary} onClick={() => navigate(url)}>
              Начать тренировку
            </button>
            <div className="flex justify-between gap-2">
              <button className={secondary} onClick={() => navigate(url + '&edit=1')}>
                Изменить
              </button>
              <button
                className="px-2 text-sm text-danger"
                onClick={async () => {
                  if (!confirm('Удалить шаблон «' + t.name + '»? Записанные тренировки сохранятся.')) return;
                  try {
                    await changeTemplate(t.id);
                  } catch {
                    setError('Не удалось удалить шаблон.');
                  }
                }}
              >
                Удалить
              </button>
            </div>
          </article>
        );
      })}
    </main>
  );
}

export function SessionScreen() {
  const { search } = useLocation();
  return <Editor key={search} />;
}

function Editor() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const source = params.get('from'),
    template = params.get('template'),
    editing = params.has('edit');
  const id = 'session:' + JSON.stringify([source, template, editing]);
  const [form, setForm] = useState<SessionForm>();
  const [picker, setPicker] = useState(false);
  const [naming, setNaming] = useState(editing);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const revision = useRef(0);
  const wods = useWods();
  const memberships = useMemberships();
  const history = useWorkouts();
  useEffect(() => {
    let alive = true;
    sessionDrafts
      .get(id)
      .then(async (stored) => {
        const value = stored ?? (await loadSession(id, source, template));
        if (alive) {
          setForm(value);
          if (stored) setStatus('Открыт черновик');
        }
      })
      .catch(() => {
        if (alive) setError('Не удалось открыть занятие. Вернитесь к списку.');
      });
    return () => {
      alive = false;
    };
  }, [id, source, template]);
  if (!form)
    return (
      <main className="p-5">
        <Back />
        <p>{error || 'Загрузка…'}</p>
      </main>
    );
  const current = form;
  const pass = memberships.find((m) => m.startDate <= current.date && m.expiryDate >= current.date);
  function change(patch: Partial<SessionForm>) {
    if (lock.current) return;
    const next = { ...current, ...patch };
    setForm(next);
    setError('');
    const token = ++revision.current;
    setStatus('Сохраняем…');
    sessionDrafts
      .put(next)
      .then(() => {
        if (token === revision.current) setStatus('Черновик сохранён');
      })
      .catch(() => {
        if (token === revision.current) setStatus('Черновик не сохранён');
      });
  }
  function patchBlock(i: number, patch: Partial<BlockInput>) {
    change({ blocks: current.blocks.map((b, index) => (i === index ? { ...b, ...patch } : b)) });
  }
  function move(i: number, delta: number) {
    const blocks = current.blocks.slice();
    blocks.splice(i + delta, 0, ...blocks.splice(i, 1));
    change({ blocks });
  }
  function add(b: TemplateBlock) {
    change({ blocks: [...current.blocks, blank(b)] });
    setPicker(false);
  }
  async function reset() {
    if (lock.current || !confirm('Сбросить изменения черновика?')) return;
    try {
      const fresh = await loadSession(id, source, template);
      await sessionDrafts.delete(id);
      setForm(fresh);
      setStatus('');
      setError('');
      setNaming(editing);
    } catch {
      setError('Источник больше недоступен. Черновик сохранён.');
    }
  }
  async function save() {
    if (lock.current) return;
    if (!current.blocks.length || current.blocks.some((b) => !b.name.trim())) {
      setError('Добавьте блок и укажите название каждого блока.');
      return;
    }
    if (naming && !current.name.trim()) {
      setError('Введите название шаблона.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (naming) {
        const target = editing && template ? template : crypto.randomUUID();
        const hasResults = current.blocks.some(
          (b) =>
            Object.values(b.result).some((v) => v != null) ||
            b.sets.some((s) => s.weightKg != null || s.reps != null),
        );
        await changeTemplate(target, asTemplate(current, target), hasResults ? undefined : id);
        if (hasResults) {
          setNaming(false);
          setStatus('Шаблон сохранён. Результаты остаются в черновике.');
          lock.current = false;
          setBusy(false);
          return;
        }
        navigate('/templates', { replace: true });
      } else {
        await recordSession(current, pass?.id ?? null);
        navigate(
          current.date === todayISO()
            ? '/'
            : '/stats?month=' + current.date.slice(0, 7) + '&day=' + current.date,
          { replace: true },
        );
      }
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Не удалось сохранить. Проверьте данные и повторите.',
      );
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+12px)]">
      <Back />
      <h1 className="break-words text-2xl">
        {editing
          ? template
            ? 'Изменить шаблон'
            : 'Новый шаблон'
          : template
            ? current.name
            : 'Повторить целиком'}
      </h1>
      {!editing && (
        <label className="block text-sm">
          Дата тренировки
          <input
            className={input + ' mt-1'}
            type="date"
            value={current.date}
            onChange={(e) => change({ date: e.target.value })}
          />
        </label>
      )}
      {status === 'Открыт черновик' && (
        <button className={secondary + ' w-full'} onClick={reset}>
          Начать заново
        </button>
      )}
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>Блоков · {current.blocks.length}</span>
        <span role="status">{status}</span>
      </div>
      {current.blocks.map((b, i) => {
        const wod = wods.find((w) => w.id === b.wodId);
        const prior =
          !editing && b.format === 'Strength' ? priorStrength(history, current.date, b) : undefined;
        const desc = wod?.description || describeMovements(b.movements ?? []);
        return (
          <article key={b.key} className="space-y-3 rounded-2xl bg-surface p-3">
            <div className="flex items-center gap-1">
              <span className="mr-auto text-xs font-bold uppercase text-accent">Блок {i + 1}</span>
              <button
                aria-label={'Поднять блок ' + (i + 1)}
                disabled={!i}
                className="size-11 text-xl disabled:opacity-25"
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                aria-label={'Опустить блок ' + (i + 1)}
                disabled={i === current.blocks.length - 1}
                className="size-11 text-xl disabled:opacity-25"
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                aria-label={'Убрать блок ' + (i + 1)}
                className="size-11 text-xl text-muted"
                onClick={() => {
                  if (
                    (Object.values(b.result).some((v) => v != null) ||
                      b.sets.some((s) => s.weightKg != null || s.reps != null)) &&
                    !confirm('Убрать блок с введённым результатом?')
                  )
                    return;
                  change({ blocks: current.blocks.filter((x) => x.key !== b.key) });
                }}
              >
                ×
              </button>
            </div>
            {b.wodId ? (
              <h2 className="break-words text-xl">{b.name}</h2>
            ) : (
              <input
                className={input}
                placeholder="Название блока"
                aria-label={'Название блока ' + (i + 1)}
                value={b.name}
                onChange={(e) => patchBlock(i, { name: e.target.value })}
              />
            )}
            {desc && <p className="break-words text-sm text-muted">{desc}</p>}
            <div className="flex items-center gap-2">
              {b.wodId || !editing ? (
                <span className="mr-auto text-sm font-semibold">
                  {WOD_FORMATS.find((f) => f.value === b.format)?.label}
                </span>
              ) : (
                <select
                  aria-label={'Формат блока ' + (i + 1)}
                  className={secondary + ' min-w-0 flex-1'}
                  value={b.format}
                  onChange={(e) => {
                    const format = e.target.value as TemplateBlock['format'];
                    patchBlock(i, {
                      format,
                      resultType: resultTypeForFormat(format),
                      track: format === 'Strength' ? 'strength' : 'custom',
                      sets: [],
                    });
                  }}
                >
                  {WOD_FORMATS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              )}
              <button
                aria-label={'Вариант блока ' + (i + 1)}
                className={secondary}
                onClick={() => patchBlock(i, { scaling: b.scaling === 'rx' ? 'scaled' : 'rx' })}
              >
                {b.scaling === 'rx' ? 'Rx' : 'Scaled'}
              </button>
            </div>
            {editing && b.format === 'Strength' && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm">Подходов · {b.sets.length || 1}</span>
                <button
                  aria-label="Уменьшить число подходов"
                  className={secondary}
                  disabled={b.sets.length < 2}
                  onClick={() => patchBlock(i, { sets: b.sets.length === 2 ? [] : b.sets.slice(1) })}
                >
                  −
                </button>
                <button
                  aria-label="Добавить подход"
                  className={secondary}
                  disabled={b.sets.length >= 1000}
                  onClick={() => patchBlock(i, { sets: b.sets.length ? [...b.sets, {}] : [{}, {}] })}
                >
                  +
                </button>
              </div>
            )}
            {prior?.[0] && !b.sets.length && (
              <p className="text-sm text-muted">
                В прошлый раз · {prior[0].weightKg} кг × {prior[0].reps}
              </p>
            )}
            {!editing &&
              (b.sets.length ? (
                <StrengthSets
                  sets={b.sets}
                  previous={prior}
                  onChange={(sets) => patchBlock(i, { sets, result: {} })}
                />
              ) : (
                <ResultInput
                  resultType={b.resultType}
                  result={b.result}
                  onChange={(result) => patchBlock(i, { result })}
                />
              ))}
            {!editing && b.format === 'Strength' && !b.sets.length && (
              <FirstSet result={b.result} start={(sets) => patchBlock(i, { sets, result: {} })} />
            )}
            {!editing && b.format === 'Strength' && !b.sets.length && (
              <button
                className={secondary + ' w-full'}
                onClick={() =>
                  patchBlock(i, {
                    sets: [{ weightKg: b.result.weightKg, reps: b.result.reps }, {}],
                    result: {},
                  })
                }
              >
                Добавить подход
              </button>
            )}
          </article>
        );
      })}
      {editing && (
        <button className={secondary + ' w-full'} onClick={() => setPicker(true)}>
          Добавить блок
        </button>
      )}
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5"
          checked={current.count}
          onChange={(e) => change({ count: e.target.checked })}
        />
        {editing
          ? 'Засчитывать занятие по умолчанию'
          : pass
            ? 'Засчитать одно посещение по абонементу'
            : 'Засчитать одно посещение'}
      </label>
      {naming && (
        <label className="block text-sm">
          Название шаблона
          <input
            className={input + ' mt-1'}
            value={current.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
      )}
      {!editing && (
        <p className="text-xs text-muted">
          {naming
            ? 'В шаблон войдёт только структура занятия.'
            : 'Можно оставить результаты пустыми и внести их позже в журнале.'}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button className={primary} disabled={busy} onClick={save}>
        {naming ? 'Сохранить шаблон' : 'Сохранить тренировку'}
      </button>
      {!editing && (
        <button className={secondary + ' w-full'} disabled={busy} onClick={() => setNaming(!naming)}>
          {naming ? 'Вернуться к тренировке' : 'Сохранить как шаблон'}
        </button>
      )}
      <button className="w-full text-sm text-muted" disabled={busy} onClick={reset}>
        Сбросить изменения
      </button>
      {picker && (
        <WodPicker
          wods={wods}
          favorites={wods.filter((w) => w.isFavorite).map((w) => w.id)}
          onClose={() => setPicker(false)}
          onPick={(w) =>
            add({
              name: w.name,
              wodId: w.id,
              format: w.format,
              resultType: w.resultType,
              track: 'metcon',
              scaling: 'rx',
              setCount: 0,
            })
          }
          onCustom={(name, format) =>
            add({
              name,
              wodId: null,
              format,
              resultType: resultTypeForFormat(format),
              track: 'custom',
              scaling: 'rx',
              setCount: 0,
            })
          }
        />
      )}
    </main>
  );
}

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMemberships, useWods, useMovements } from '../lib/hooks';
import { useSettingsStore } from '../store/settingsStore';
import { nameOf } from '../lib/analytics';
import { daysSince, scoreText, variantLabel } from '../lib/benchmarks';
import { progressMap, visitCosts } from '../lib/profile';
import { todayISO } from '../lib/format';
import type { Attendance, Workout, Skill, CheckIn } from '../types';

const box = 'space-y-3 rounded-2xl bg-surface p-4';
const field = 'mt-1 min-h-11 w-full min-w-0 appearance-none rounded-xl bg-board p-2 text-base text-chalk';
const action = 'min-h-11 w-full rounded-xl bg-accent px-2 font-bold text-board disabled:opacity-40';
const muted = 'text-xs leading-relaxed text-muted';
const date = (v: string) => v.split('-').reverse().join('.');
type Props = { workouts: Workout[]; attendance: Attendance[]; year: number };
const money = (n: number, currency: string) =>
  n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ' + (currency === 'RUB' ? '₽' : currency);

export function ProfilePanels(props: Props) {
  const [panel, setPanel] = useState(0);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {['Карта прогресса', 'Навыки', 'Восстановление', 'Стоимость'].map((name, i) => (
          <button
            key={i}
            aria-pressed={i === panel}
            onClick={() => setPanel(i)}
            className={
              'min-h-11 rounded-xl px-1 text-sm font-bold ' +
              (i === panel ? 'bg-accent text-board' : 'bg-surface text-chalk')
            }
          >
            {name}
          </button>
        ))}
      </div>
      <div hidden={panel !== 0}>
        <MapPanel {...props} />
      </div>
      <div hidden={panel !== 1}>
        <Skills />
      </div>
      <div hidden={panel !== 2}>
        <Recovery {...props} />
      </div>
      <div hidden={panel !== 3}>
        <Costs {...props} />
      </div>
    </>
  );
}

function MapPanel({ workouts, year }: Props) {
  const navigate = useNavigate();
  const wods = useWods();
  const names = new Map(wods.map((w) => [w.id, w]));
  const today = todayISO();
  const { pairs, missing } = useMemo(() => progressMap(workouts, year, today), [workouts, year, today]);
  const lanes = [
    { trend: 1, name: 'Сильные стороны', color: 'bg-accent', sign: '↑' },
    { trend: -1, name: 'Зоны роста', color: 'bg-orange-400', sign: '↓' },
    { trend: 0, name: 'Без изменений', color: 'bg-muted', sign: '=' },
  ];
  return (
    <section className={box}>
      <h2 className="text-lg font-bold">Моя динамика · {year}</h2>
      {pairs.length ? (
        <>
          <div className="flex h-3 overflow-hidden rounded-full">
            {lanes.map((l) => (
              <span
                key={l.trend}
                className={l.color}
                style={{
                  width: (pairs.filter((p) => p.trend === l.trend).length * 100) / pairs.length + '%',
                }}
              />
            ))}
          </div>
          {lanes.map((l) => {
            const list = pairs.filter((p) => p.trend === l.trend);
            return (
              <details
                key={l.trend}
                open={list.length > 0 && list.length <= 3}
                className="border-b border-muted/20"
              >
                <summary className="cursor-pointer py-3 text-sm font-bold">
                  <span className={'mr-2 inline-block size-2 rounded-full ' + l.color} />
                  {l.name} · {list.length}
                </summary>
                {list.map(({ first, last }) => (
                  <button
                    key={last.id + ':' + last.result.reps}
                    className="block w-full rounded-xl bg-board p-3 text-left mb-2"
                    onClick={() => navigate('/entry/' + encodeURIComponent(last.id))}
                  >
                    <span className="block break-words font-bold">{nameOf(last, names)}</span>
                    <span className={muted}>{variantLabel(last)}</span>
                    <strong className="block tabular">
                      {scoreText(first)} → {scoreText(last)} {l.sign}
                    </strong>
                    <span className={muted}>
                      {date(first.date)} → {date(last.date)}
                    </span>
                  </button>
                ))}
              </details>
            );
          })}
        </>
      ) : (
        <p className="text-sm">Для сравнения нужны результаты одного упражнения в разные дни.</p>
      )}
      {missing > 0 && <p className={muted}>Без повторной попытки · {missing}</p>}
      <p className={muted}>
        Сравниваем последний результат года с последним до начала года или с первым в этом году. Берём лучший
        результат дня при одинаковых формате, Rx/Scaled и числе повторений для веса. Рост и снижение отражают
        только вашу историю.
      </p>
    </section>
  );
}

function Costs({ workouts, attendance, year }: Props) {
  const passes = useMemberships();
  const navigate = useNavigate();
  const { totals, items, missing } = visitCosts(workouts, attendance, passes, year, todayISO());
  return (
    <section className={box}>
      <h2 className="text-lg font-bold">Стоимость занятия · {year}</h2>
      {!items.length && (
        <p className="text-sm">Для расчёта нужны посещения по абонементу с указанной ценой.</p>
      )}
      {[...totals].map(([currency, t]) => (
        <div key={currency}>
          <strong className="text-3xl tabular text-accent">{money(t.amount / t.visits, currency)}</strong>
          <p className={muted}>
            В среднем за занятие · {money(t.amount, currency)} за {t.visits} посещ.
          </p>
        </div>
      ))}
      {items.map(({ pass, all, year: used, unit, currency }) => (
        <div key={pass.id} className="rounded-xl bg-board p-3 text-sm">
          <strong>
            {date(pass.startDate)} — {date(pass.expiryDate)}
          </strong>
          <p>
            {money(pass.price!, currency)} / {all} посещ. = {money(unit, currency)}
          </p>
          <p className={muted}>За выбранный год · {used} посещ.</p>
          {pass.type === 'limited' && pass.totalSessions > 0 && (
            <p className={muted}>
              По тарифу · {money(pass.price! / pass.totalSessions, currency)} за занятие
            </p>
          )}
        </div>
      ))}
      {missing > 0 && <p className={muted}>Без данных о цене или абонементе · {missing} посещ.</p>}
      <p className={muted}>
        Цена абонемента делится на все его фактические посещения. В среднее входят только посещения выбранного
        года с известной ценой. По активным абонементам сумма ещё изменится.
      </p>
      <button className="min-h-11 font-bold text-accent" onClick={() => navigate('/membership')}>
        Мои абонементы →
      </button>
    </section>
  );
}

function Skills() {
  const { settings, update } = useSettingsStore();
  const skills = settings.athleteSkills ?? [];
  const movements = useMovements();
  const [item, setItem] = useState<Skill>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const today = todayISO();
  async function save(s: Skill, remove = false) {
    const name = s.name.trim();
    const rest = skills.filter((x) => x.id !== s.id);
    if (!remove && (!name || !s.date || s.date > today))
      return setError('Укажите название и дату не позже сегодняшней.');
    if (!remove && rest.some((x) => x.name.toLowerCase() === name.toLowerCase()))
      return setError('Этот навык уже в списке.');
    setBusy(true);
    try {
      await update({ athleteSkills: remove ? rest : [{ ...s, name }, ...rest] });
      setItem(undefined);
      setError('');
    } catch {
      setError('Не удалось сохранить изменения.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={box}>
      <h2 className="text-lg font-bold">Навыки за всё время</h2>
      <p className="font-bold text-accent">
        Освоено · {skills.filter((s) => s.status === 'mastered').length} из {skills.length}
      </p>
      {!item ? (
        <button
          className={action}
          onClick={() => setItem({ id: crypto.randomUUID(), date: today, name: '', status: 'learning' })}
        >
          + Добавить навык
        </button>
      ) : (
        <div className="space-y-3 text-sm">
          <label className="block">
            Название навыка
            <input
              list="skill-list"
              className={field}
              placeholder="Например, выход на кольцах"
              value={item.name}
              onChange={(e) => setItem({ ...item, name: e.target.value })}
            />
          </label>
          <datalist id="skill-list">
            {movements.map((m) => (
              <option key={m.id} value={m.nameRu}>
                {m.nameEn}
              </option>
            ))}
          </datalist>
          <label className="block">
            Статус навыка
            <select
              className={field}
              value={item.status}
              onChange={(e) => setItem({ ...item, status: e.target.value as Skill['status'], date: today })}
            >
              <option value="learning">В процессе</option>
              <option value="mastered">Освоено</option>
            </select>
          </label>
          <label className="block">
            {item.status === 'learning' ? 'Начало работы' : 'Дата освоения'}
            <input
              type="date"
              max={today}
              className={field}
              value={item.date}
              onChange={(e) => setItem({ ...item, date: e.target.value })}
            />
          </label>
          <button className={action} disabled={busy} onClick={() => save(item)}>
            Сохранить навык
          </button>
          <button
            className="min-h-11"
            onClick={() => {
              setItem(undefined);
              setError('');
            }}
          >
            Отмена
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {skills.map((s) => (
        <div key={s.id} className="rounded-xl bg-board p-3">
          <strong className="break-words">{s.name}</strong>
          <p className="text-sm">
            {s.status === 'mastered' ? '✓ Освоено' : 'В процессе'} · {date(s.date)}
          </p>
          <div className="flex justify-between gap-2 text-sm">
            <button
              disabled={busy}
              className="min-h-11 font-bold text-accent"
              onClick={() => {
                setItem(s);
                setError('');
              }}
            >
              Изменить
            </button>
            {s.status === 'learning' && (
              <button
                disabled={busy}
                className="min-h-11 font-bold"
                onClick={() => save({ ...s, status: 'mastered', date: today })}
              >
                Освоено
              </button>
            )}
            <button
              disabled={busy}
              aria-label={'Удалить навык ' + s.name}
              className="min-h-11 text-muted"
              onClick={() => {
                if (confirm('Удалить навык «' + s.name + '»?')) save(s, true);
              }}
            >
              Удалить
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

function Recovery({ workouts, attendance, year }: Props) {
  const { settings, update } = useSettingsStore();
  const items = settings.checkIns ?? [];
  const today = todayISO();
  const [day, setDay] = useState(today);
  const current = items.find((x) => x.date === day);
  const [draft, setDraft] = useState<CheckIn>();
  const [hours, setHours] = useState<string>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const item = draft ?? current ?? { date: day, note: '' };
  function select(d: string) {
    setDay(d);
    setDraft(undefined);
    setHours(undefined);
    setStatus('');
  }
  async function save(remove = false) {
    const sleep =
      hours === undefined ? item.sleep : hours.trim() === '' ? undefined : Number(hours.replace(',', '.'));
    if (!day || day > today || (sleep != null && (!Number.isFinite(sleep) || sleep < 0 || sleep > 24)))
      return setStatus('Проверьте дату и длительность сна от 0 до 24 ч.');
    if (!remove && sleep == null && !item.recovery && !item.fatigue && !item.note.trim())
      return setStatus('Заполните хотя бы одно поле.');
    const next = items.filter((x) => x.date !== day);
    if (!remove) next.push({ ...item, date: day, sleep });
    setBusy(true);
    try {
      await update({ checkIns: next.sort((a, b) => b.date.localeCompare(a.date)) });
      select(day);
      setStatus(remove ? 'Запись удалена' : 'Самочувствие сохранено');
    } catch {
      setStatus('Ошибка сохранения. Повторите попытку.');
    } finally {
      setBusy(false);
    }
  }
  const week = items.filter((x) => daysSince(x.date, today) >= 0 && daysSince(x.date, today) < 7);
  const dates = [
    ...workouts.filter((w) => !w.parentWorkoutId && w.countsAsTraining !== false),
    ...attendance,
  ].map((w) => daysSince(w.date, today));
  const past = dates.filter((n) => n >= 0).sort((a, b) => a - b);
  const gap = past.findIndex((n, i) => n - (past[i - 1] ?? 0) >= 14);
  const history = items.filter((x) => x.date.startsWith(year + '-'));
  return (
    <section className={box}>
      <h2 className="text-lg font-bold">Самочувствие</h2>
      <p className={muted}>
        Отметок за 7 дней · {week.length}. Средние значения по заполненным полям
      </p>
      <div className="grid grid-cols-3 gap-1">
        {(['sleep', 'fatigue', 'recovery'] as const).map((key, i) => {
          const values = week.flatMap((x) => x[key] ?? []);
          return (
            <div key={key} className="rounded-lg bg-board py-3 text-center">
              <p className="text-xs text-muted">{['Сон', 'Усталость', 'Восст.'][i]}</p>
              <strong>
                {values.length
                  ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) + (i ? '/5' : ' ч')
                  : '—'}
              </strong>
            </div>
          );
        })}
      </div>
      <p className={muted}>
        Посещений за 7 дней · {dates.filter((n) => n >= 0 && n < 7).length}, за предыдущие 7 дней ·{' '}
        {dates.filter((n) => n >= 7 && n < 14).length}
      </p>
      {gap >= 0 && (past[gap - 1] ?? 0) < 28 && (
        <div className="rounded-xl bg-board p-3 text-sm">
          <strong>Возвращение после перерыва</strong>
          <p>
            Дней между отметками · {past[gap] - (past[gap - 1] ?? 0)}. Посещений после паузы · {gap}.
          </p>
          <p className={muted}>
            Сравнивайте частоту занятий по неделям и отмечайте восстановление после каждой тренировки.
          </p>
        </div>
      )}
      <label className="block text-sm">
        Дата отметки
        <input
          className={field}
          type="date"
          value={day}
          max={today}
          onChange={(e) => select(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Сон, ч
        <input
          className={field}
          inputMode="decimal"
          placeholder="Например, 7,5"
          value={hours ?? item.sleep ?? ''}
          onChange={(e) => setHours(e.target.value)}
        />
      </label>
      {(['fatigue', 'recovery'] as const).map((key, i) => (
        <fieldset key={key}>
          <legend className="text-sm">{i ? 'Восстановление' : 'Усталость'}</legend>
          <div className="my-1 grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={(i ? 'Восстановление ' : 'Усталость ') + n}
                aria-pressed={item[key] === n}
                className={
                  'min-h-11 rounded-lg font-bold ' + (item[key] === n ? 'bg-accent text-board' : 'bg-board')
                }
                onClick={() => setDraft({ ...item, [key]: item[key] === n ? undefined : n })}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted">
            <span>{i ? 'Низкое' : 'Нет'}</span>
            <span>{i ? 'Полное' : 'Сильная'}</span>
          </div>
        </fieldset>
      ))}
      <textarea
        className={field}
        aria-label="Заметка о самочувствии"
        value={item.note}
        placeholder="Как прошёл день?"
        onChange={(e) => setDraft({ ...item, note: e.target.value })}
      />
      <button className={action} disabled={busy} onClick={() => save()}>
        Сохранить самочувствие
      </button>
      {current && (
        <button
          className="min-h-11 text-sm text-muted"
          disabled={busy}
          onClick={() => {
            if (confirm('Удалить отметку за ' + date(day) + '?')) save(true);
          }}
        >
          Удалить отметку
        </button>
      )}
      {status && <p role="status">{status}</p>}
      <h3 className="font-bold">История · {year}</h3>
      {!history.length && <p className={muted}>За этот год отметок нет.</p>}
      {history.map((x) => (
        <button
          key={x.date}
          className="block w-full rounded-xl bg-board p-3 text-left text-sm"
          onClick={() => select(x.date)}
        >
          <strong>{date(x.date)}</strong>
          <p>
            Сон {x.sleep ?? '—'} ч · Усталость {x.fatigue ?? '—'} · Восстановление {x.recovery ?? '—'}
          </p>
          <p className="break-words text-muted">{x.note}</p>
        </button>
      ))}
    </section>
  );
}

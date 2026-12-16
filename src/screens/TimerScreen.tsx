import { Builder, SequenceRun } from './SequenceScreen';
import type { wodTimer } from '../lib/wodTimer';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { IconChevronLeft, IconPlay, IconPause, IconReset } from '../components/Icons';
import {
  beep,
  countdownBeep,
  goBeep,
  finalBeep,
  initAudio,
  releaseWakeLock,
  requestWakeLock,
} from '../lib/timerAudio';

import { useSettingsStore } from '../store/settingsStore';
import type { TimerRecord } from '../types';

import { applyPreset, defaults, duration, elapsed, useTimer, type Mode } from '../store/timerStore';

const MODES: { value: Mode; label: string }[] = [
  { value: 'fortime', label: 'For Time' },
  { value: 'amrap', label: 'AMRAP' },
  { value: 'emom', label: 'EMOM' },
  { value: 'tabata', label: 'Tabata' },
];

const EMPTY_HISTORY: TimerRecord[] = [];

function fmt(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec + 0.0001));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

export function TimerScreen() {
  const session = useTimer((s) => s.session);
  const location = useLocation();
  if (session?.sequence) return <SequenceRun session={session} run={session.sequence} />;
  if (!session && new URLSearchParams(location.search).has('sequence')) return <Builder />;
  return <SingleTimer />;
}
function SingleTimer() {
  const navigate = useNavigate();

  const history = useSettingsStore((s) => s.settings.timerHistory ?? EMPTY_HISTORY);
  const updateSettings = useSettingsStore((s) => s.update);
  const { session, presets, start: begin, pause, resume: restart, finish, reset: clear } = useTimer();
  const status = session?.status ?? 'idle';
  const launch = useLocation().state?.timer as ReturnType<typeof wodTimer> | undefined;
  const [config, setConfig] = useState(session?.config ?? launch?.config ?? defaults);
  const link = session ? session.link : launch?.link.mode === config.mode ? launch.link : undefined;
  const conflict = session && launch && session.link?.id !== launch.link.id;
  const { mode, prepEnabled, amrapMin, amrapSec, emomInterval, emomRounds, tabWork, tabRest, tabRounds } =
    config;
  const modePresets = presets.filter((p) => p.config.mode === mode);
  const totalSec = duration(config);
  const [large, setLarge] = useState(Boolean(session));
  const saved = history.some((r) => r.id === session?.id);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [frame, setFrame] = useState(() => elapsed(session));
  const displayMs = status === 'running' ? frame : elapsed(session);

  // Сигналы на границах целых секунд. Отсчёт — громкий «часовой» бип.
  const onSecond = useCallback(
    (w: number) => {
      if (w < 0) {
        if (w >= -3) countdownBeep();
        return;
      }
      if (w === 0) {
        goBeep(); // старт
        return;
      }
      if (mode === 'amrap') {
        const rem = totalSec - w;
        if (rem > 0 && rem <= 3) countdownBeep();
      } else if (mode === 'emom') {
        if (w < totalSec) {
          if (w % emomInterval === 0) goBeep();
          else {
            const left = emomInterval - (w % emomInterval);
            if (left <= 3) countdownBeep();
          }
        }
      } else if (mode === 'tabata') {
        const cyc = tabWork + tabRest;
        const phase = (t: number) => (t % cyc < tabWork ? 'work' : 'rest');
        const left = cyc - (w % cyc) > tabRest ? tabWork - (w % cyc) : cyc - (w % cyc);
        if (w < totalSec && phase(w) !== phase(w - 1)) {
          beep(phase(w) === 'work' ? 1320 : 600, 0.4, 1);
        } else if (w < totalSec && left <= 3 && left > 0) {
          countdownBeep();
        }
      }
    },
    [mode, totalSec, emomInterval, tabWork, tabRest],
  );

  useEffect(() => {
    if (session?.status !== 'running') return;
    let last = -Infinity;
    let raf: number;
    function tick() {
      const ms = elapsed(session);
      if (ms >= totalSec * 1000) {
        finish();
        finalBeep();
        return;
      }
      const whole = Math.floor(ms / 1000);
      if (whole !== last) onSecond(whole);
      last = whole;
      setFrame(ms);
      raf = requestAnimationFrame(tick);
    }
    const wake = () => {
      if (document.visibilityState === 'visible') void requestWakeLock();
    };
    wake();
    document.addEventListener('visibilitychange', wake);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', wake);
      releaseWakeLock();
    };
  }, [session, finish, onSecond, totalSec]);

  function start() {
    if (totalSec <= 0) return;
    initAudio();
    setFrame(prepEnabled ? -10000 : 0);
    setSaveError('');
    setLarge(true);
    begin(config, link);
  }
  function resume() {
    initAudio();
    setFrame(elapsed(session));
    restart();
  }
  function reset() {
    clear();
    if (launch) setConfig(launch.config);
    setLarge(false);
    setSaveError('');
  }
  function savePreset() {
    const name = prompt('Название пресета')?.trim();
    if (!name) return;
    const existing = modePresets.find((p) => p.name === name);
    if (existing && !confirm('Заменить пресет?')) return;
    useTimer.setState({ presets: [{ name, config }, ...presets.filter((p) => p !== existing)] });
  }
  async function saveResult() {
    if (!session || saved || saving || status !== 'done') return;
    setSaving(true);
    setSaveError('');
    try {
      const record: TimerRecord = {
        id: session.id,
        date: new Date().toISOString(),
        mode,
        seconds: Math.max(0, Math.floor(displayMs / 1000)),
        plannedSeconds: Number.isFinite(totalSec) ? totalSec : null,
        intervalSeconds: mode === 'emom' ? emomInterval : undefined,
        rounds: mode === 'emom' ? emomRounds : mode === 'tabata' ? tabRounds : undefined,
        workSeconds: mode === 'tabata' ? tabWork : undefined,
        restSeconds: mode === 'tabata' ? tabRest : undefined,
      };
      await updateSettings({ timerHistory: [record, ...history].slice(0, 100) });
    } catch {
      setSaveError('Не удалось сохранить результат. Повторите попытку.');
    } finally {
      setSaving(false);
    }
  }
  function toJournal() {
    const elapsed = Math.max(0, Math.floor(displayMs / 1000));
    const format =
      mode === 'fortime' ? 'ForTime' : mode === 'amrap' ? 'AMRAP' : mode === 'emom' ? 'EMOM' : 'Other';
    const plan =
      mode === 'emom'
        ? emomRounds + ' × ' + emomInterval + ' с'
        : mode === 'tabata'
          ? tabRounds + ' × ' + tabWork + ' с / ' + tabRest + ' с'
          : mode === 'amrap'
            ? fmt(totalSec)
            : '';
    navigate(
      '/log?' +
        new URLSearchParams({
          timerFormat: format,
          timerSeconds: String(elapsed),
          timerMode: mode,
          plan,
          ...(link ? { wod: link.id, scaling: link.scaling } : {}),
        }),
    );
  }
  const active = status === 'running' || status === 'paused';
  const sec = displayMs / 1000;

  // Основной и вспомогательный дисплей
  let big = fmt(sec);
  let phaseLabel = '';
  let subline = '';
  let accentPhase = false;

  if (sec < 0) {
    big = String(Math.ceil(-sec));
    phaseLabel = 'Приготовьтесь';
  } else if (mode === 'fortime') {
    phaseLabel = 'For Time';
  } else if (mode === 'amrap') {
    big = fmt(Math.ceil(totalSec - sec));
    phaseLabel = 'AMRAP';
    subline = `Всего ${fmt(totalSec)}`;
  } else if (mode === 'emom') {
    const round = Math.min(emomRounds, Math.floor(sec / emomInterval) + 1);
    const left = emomInterval - (Math.floor(sec) % emomInterval);
    big = fmt(status === 'done' ? 0 : left);
    phaseLabel = status === 'done' ? 'Готово' : `Раунд ${round} / ${emomRounds}`;
    subline = `EMOM · интервал ${fmt(emomInterval)}`;
  } else if (mode === 'tabata') {
    const cyc = tabWork + tabRest;
    const round = Math.min(tabRounds, Math.floor(sec / cyc) + 1);
    const pos = Math.floor(sec) % cyc;
    const isWork = pos < tabWork;
    const left = isWork ? tabWork - pos : cyc - pos;
    big = fmt(status === 'done' ? 0 : left);
    phaseLabel = status === 'done' ? 'Готово' : isWork ? 'РАБОТА' : 'ОТДЫХ';
    accentPhase = isWork && status !== 'done';
    subline = `Раунд ${round} / ${tabRounds}`;
  }

  const wall = large && (active || status === 'done');
  return (
    <div
      className={
        wall
          ? 'timer-wall'
          : 'flex min-h-[100dvh] flex-col px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]'
      }
    >
      <button
        onClick={() => {
          if (wall) {
            setLarge(false);
            return;
          }
          if (window.history.state?.idx > 0) navigate(-1);
          else navigate('/');
        }}
        className={
          wall
            ? 'timer-exit'
            : 'screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted'
        }
      >
        <IconChevronLeft size={16} />
        {wall ? 'Свернуть' : 'Назад'}
      </button>
      {!wall && <h1 className="mb-4 text-[22px] font-extrabold text-chalk">Таймер</h1>}
      {!session && (
        <button
          className="mb-4 min-h-12 rounded-xl bg-accent/10 text-sm font-bold text-accent"
          onClick={() => navigate('/timer?sequence=1')}
        >
          Конструктор последовательностей →
        </button>
      )}
      {conflict && (
        <p role="status" className="text-center text-sm text-muted">
          Открыт предыдущий замер. Для {launch.link.name} сначала сбросьте таймер.
        </p>
      )}
      {link && (
        <p className="mb-2 truncate text-center text-sm font-bold">
          {link.name} · {link.scaling === 'rx' ? 'Rx' : 'Scaled'}
        </p>
      )}
      {!session && link && launch?.manual && (
        <p className="mb-2 text-sm text-muted">
          Время не указано однозначно. Проверьте настройки перед стартом.
        </p>
      )}
      {!wall && (active || status === 'done') && (
        <button onClick={() => setLarge(true)} className="mb-2 rounded-xl bg-surface py-3 text-chalk">
          На весь экран
        </button>
      )}

      {!active && status !== 'done' && (
        <div className="mb-5 flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.value}
              onClick={() => setConfig({ ...config, mode: m.value })}
              className={`flex-1 rounded-xl py-2.5 text-[13px] font-bold ${
                mode === m.value ? 'bg-accent text-board' : 'bg-surface text-muted'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {/* Дисплей */}
      <div
        className={
          wall ? 'timer-face' : 'my-2 flex flex-col items-center justify-center rounded-3xl bg-surface py-10'
        }
      >
        <span
          className={`text-[13px] font-bold uppercase tracking-[0.2em] ${
            accentPhase ? 'text-accent' : sec < 0 ? 'text-accent' : 'text-muted'
          }`}
        >
          {phaseLabel}
        </span>
        <span
          className={`tabular mt-2 font-extrabold leading-none ${wall ? 'timer-digits' : 'text-[72px]'} ${accentPhase ? 'text-accent' : 'text-chalk'}`}
        >
          {big}
        </span>
        {subline && <span className="mt-2 text-[13px] text-muted">{subline}</span>}
        {status === 'done' && <span className="mt-2 text-muted">Время: {fmt(sec)}</span>}
      </div>

      {/* Настройки режима */}
      {!active && status !== 'done' && (
        <div className="mt-5">
          {mode === 'amrap' && (
            <Row label="Длительность">
              <Stepper
                value={amrapMin}
                onChange={(v) => setConfig({ ...config, amrapMin: v })}
                min={0}
                max={99}
                suffix="мин"
              />
              <Stepper
                value={amrapSec}
                onChange={(v) => setConfig({ ...config, amrapSec: v })}
                min={0}
                max={59}
                step={5}
                suffix="сек"
              />
            </Row>
          )}
          {mode === 'emom' && (
            <>
              <Row label="Интервал">
                <Stepper
                  value={emomInterval}
                  onChange={(v) => setConfig({ ...config, emomInterval: v })}
                  min={10}
                  max={300}
                  step={5}
                  suffix="сек"
                />
              </Row>
              <Row label="Раундов">
                <Stepper
                  value={emomRounds}
                  onChange={(v) => setConfig({ ...config, emomRounds: v })}
                  min={1}
                  max={60}
                  suffix="×"
                />
              </Row>
            </>
          )}
          {mode === 'tabata' && (
            <>
              <Row label="Работа / отдых">
                <Stepper
                  value={tabWork}
                  onChange={(v) => setConfig({ ...config, tabWork: v })}
                  min={5}
                  max={120}
                  step={5}
                  suffix="сек"
                />
                <Stepper
                  value={tabRest}
                  onChange={(v) => setConfig({ ...config, tabRest: v })}
                  min={5}
                  max={120}
                  step={5}
                  suffix="сек"
                />
              </Row>
              <Row label="Раундов">
                <Stepper
                  value={tabRounds}
                  onChange={(v) => setConfig({ ...config, tabRounds: v })}
                  min={1}
                  max={30}
                  suffix="×"
                />
              </Row>
            </>
          )}

          {mode === 'tabata' && (
            <p className="text-sm text-muted">Финиш сразу после последней работы · {fmt(totalSec)}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {modePresets.map((p) => (
              <div key={p.name} className="flex rounded-xl bg-surface">
                <button
                  className="max-w-48 truncate p-3"
                  onClick={() => setConfig((current) => applyPreset(current, p.config))}
                >
                  {p.name}
                </button>
                <button
                  className="px-3"
                  aria-label={'Удалить пресет ' + p.name}
                  onClick={() => useTimer.setState({ presets: presets.filter((x) => x !== p) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button disabled={!totalSec} className="p-3 text-accent" onClick={savePreset}>
              + Сохранить пресет
            </button>
          </div>
          <button
            onClick={() => setConfig({ ...config, prepEnabled: !prepEnabled })}
            className="mt-2 flex w-full items-center justify-between rounded-xl bg-surface px-4 py-3"
          >
            <span className="text-[14px] font-semibold text-chalk">Отсчёт 10 секунд перед стартом</span>
            <span
              className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full px-1 transition-colors ${
                prepEnabled ? 'bg-accent' : 'bg-white/15'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-board transition-transform ${
                  prepEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>
      )}

      {status === 'idle' && totalSec === 0 && (
        <p role="alert" className="mt-3 text-danger">
          Укажите длительность больше нуля.
        </p>
      )}
      {/* Управление */}
      <div className={wall ? 'timer-controls' : 'mt-auto flex flex-wrap gap-3 pt-6'}>
        {status === 'idle' && (
          <button
            onClick={start}
            disabled={totalSec === 0}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board disabled:opacity-40"
          >
            <IconPlay size={20} />
            Старт
          </button>
        )}
        {status === 'running' && (
          <button
            onClick={pause}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-surface py-4 text-[16px] font-extrabold text-chalk"
          >
            <IconPause size={20} />
            Пауза
          </button>
        )}
        {status === 'paused' && (
          <button
            onClick={resume}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board"
          >
            <IconPlay size={20} />
            Продолжить
          </button>
        )}
        {active && sec >= 0 && (
          <button
            onClick={() => {
              finish();
              finalBeep();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board"
          >
            Финиш
          </button>
        )}
        {(active || status === 'done') && (
          <button
            aria-label="Сбросить таймер"
            onClick={() => {
              if ((active || (status === 'done' && !saved)) && !confirm('Сбросить таймер без сохранения?'))
                return;
              reset();
            }}
            className="flex items-center justify-center gap-2 rounded-2xl bg-surface px-6 py-4 text-[16px] font-extrabold text-chalk"
          >
            <IconReset size={20} />
          </button>
        )}
      </div>
      {status === 'done' && (
        <div className={wall ? 'timer-save' : 'mt-3 flex flex-wrap gap-2'}>
          <button
            disabled={saved || saving}
            onClick={() => void saveResult()}
            className="flex-1 rounded-xl bg-accent px-3 py-3 font-bold text-board disabled:opacity-60"
          >
            {saved ? 'Время сохранено' : saving ? 'Сохранение…' : 'Только в историю таймера'}
          </button>
          <button
            onClick={toJournal}
            className="flex-1 rounded-xl bg-surface px-3 py-3 font-semibold text-chalk"
          >
            Записать тренировку
          </button>
          {saveError && <p className="w-full text-danger">{saveError}</p>}
        </div>
      )}
      {!wall && status === 'idle' && history.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-chalk">История таймера</h2>
          {history.map((r) => (
            <div key={r.id} className="mb-2 flex justify-between rounded-xl bg-surface p-3">
              <div>
                <p className="font-bold uppercase text-chalk">{r.mode === 'fortime' ? 'For Time' : r.mode}</p>
                <p className="text-xs text-muted">{new Date(r.date).toLocaleString('ru-RU')}</p>
              </div>
              <div className="flex items-center gap-3">
                <strong className="tabular text-xl text-chalk">{fmt(r.seconds)}</strong>
                <button
                  aria-label="Удалить замер"
                  className="text-xs text-danger"
                  onClick={() => {
                    if (confirm('Удалить замер из истории таймера?'))
                      void updateSettings({ timerHistory: history.filter((x) => x.id !== r.id) });
                  }}
                >
                  Удалить
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-col gap-2">
      <span className="text-[13px] font-semibold uppercase tracking-wide text-muted">{label}</span>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-1 rounded-xl bg-surface px-1.5 py-1">
      <button
        onClick={() => onChange(clamp(value - step))}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[20px] font-bold text-chalk"
      >
        −
      </button>
      <span className="tabular min-w-0 flex-1 text-center text-[15px] font-bold text-chalk">
        {value}
        {suffix ? ` ${suffix}` : ''}
      </span>
      <button
        onClick={() => onChange(clamp(value + step))}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[20px] font-bold text-chalk"
      >
        +
      </button>
    </div>
  );
}

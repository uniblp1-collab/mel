import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconChevronLeft, IconPlay, IconPause, IconReset } from '../components/Icons';
import { beep, countdownBeep, goBeep, finalBeep, initAudio, releaseWakeLock, requestWakeLock } from '../lib/timerAudio';

import { useSettingsStore } from '../store/settingsStore';
import type { TimerRecord } from '../types';

type Mode = 'fortime' | 'amrap' | 'emom' | 'tabata';
type Status = 'idle' | 'running' | 'paused' | 'done';

const MODES: { value: Mode; label: string }[] = [
  { value: 'fortime', label: 'For Time' },
  { value: 'amrap', label: 'AMRAP' },
  { value: 'emom', label: 'EMOM' },
  { value: 'tabata', label: 'Tabata' },
];

const PREP_SEC = 10;
const EMPTY_HISTORY: TimerRecord[] = [];

function fmt(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec + 0.0001));
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

export function TimerScreen() {
  const navigate = useNavigate();

  const history=useSettingsStore(s=>s.settings.timerHistory??EMPTY_HISTORY);
  const updateSettings=useSettingsStore(s=>s.update);
  const [large,setLarge]=useState(false);
  const [saved,setSaved]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [mode, setMode] = useState<Mode>('amrap');
  const [status, setStatus] = useState<Status>('idle');
  const [displayMs, setDisplayMs] = useState(0); // отрицательное значение = подготовка
  const [prepEnabled, setPrepEnabled] = useState(true);

  // Конфигурация режимов
  const [amrapMin, setAmrapMin] = useState(12);
  const [amrapSec, setAmrapSec] = useState(0);
  const [emomInterval, setEmomInterval] = useState(60);
  const [emomRounds, setEmomRounds] = useState(10);
  const [tabWork, setTabWork] = useState(20);
  const [tabRest, setTabRest] = useState(10);
  const [tabRounds, setTabRounds] = useState(8);

  const runningRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const baseRef = useRef(0); // накопленные мс до текущего отрезка
  const segStartRef = useRef(0); // performance.now начала отрезка
  const lastWholeRef = useRef<number>(NaN);

  const totalSec = (() => {
    switch (mode) {
      case 'amrap':
        return amrapMin * 60 + amrapSec;
      case 'emom':
        return emomInterval * emomRounds;
      case 'tabata':
        return (tabWork + tabRest) * tabRounds;
      default:
        return Infinity; // For Time — счёт вверх, стоп вручную
    }
  })();

  const stopLoop = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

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

  const finish = useCallback(() => {
    const elapsed=baseRef.current+(runningRef.current?performance.now()-segStartRef.current:0);
    stopLoop();
    baseRef.current=Math.max(0,Number.isFinite(totalSec)?Math.min(elapsed,totalSec*1000):elapsed);
    setStatus('done');
    setDisplayMs(baseRef.current);
    finalBeep();
    releaseWakeLock();
  }, [stopLoop, totalSec]);

  const tick = useCallback(() => {
    const now = performance.now();
    const ms = baseRef.current + (now - segStartRef.current);
    const sec = ms / 1000;
    const whole = Math.floor(sec);
    if (Number.isNaN(lastWholeRef.current)) lastWholeRef.current = whole - 1;
    for (let w = Math.max(lastWholeRef.current + 1,whole-1); w <= whole; w++) onSecond(w);
    lastWholeRef.current = whole;

    if (Number.isFinite(totalSec) && sec >= totalSec) {
      finish();
      return;
    }
    setDisplayMs(ms);
    if (runningRef.current) rafRef.current = requestAnimationFrame(tick);
  }, [onSecond, totalSec, finish]);

  const start = useCallback(() => {
    if(totalSec===0)return;
    setSaved(false);setSaveError('');setLarge(true);
    initAudio();
    void requestWakeLock();
    baseRef.current = prepEnabled ? -PREP_SEC * 1000 : 0;
    lastWholeRef.current = NaN;
    segStartRef.current = performance.now();
    runningRef.current = true;
    setStatus('running');
    rafRef.current = requestAnimationFrame(tick);
  }, [prepEnabled, tick,totalSec]);

  const pause = useCallback(() => {
    const now = performance.now();
    baseRef.current = baseRef.current + (now - segStartRef.current);
    stopLoop();
    setDisplayMs(baseRef.current);
    setStatus('paused');
    releaseWakeLock();
  }, [stopLoop]);

  const resume = useCallback(() => {
    initAudio();
    void requestWakeLock();
    segStartRef.current = performance.now();
    runningRef.current = true;
    setStatus('running');
    rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const reset = useCallback(() => {
    stopLoop();
    baseRef.current = 0;
    lastWholeRef.current = NaN;
    setDisplayMs(0);
    setStatus('idle');
    setLarge(false);setSaved(false);setSaveError('');
    releaseWakeLock();
  }, [stopLoop]);

  useEffect(() => () => {
    stopLoop();
    releaseWakeLock();
  }, [stopLoop]);

  useEffect(()=>{
    if(status!=='running')return;
    const wake=()=>{if(document.visibilityState==='visible')void requestWakeLock();};
    document.addEventListener('visibilitychange',wake);return()=>document.removeEventListener('visibilitychange',wake);
  },[status]);
  async function saveResult(){
    if(saved||saving||status!=='done')return;
    setSaving(true);setSaveError('');
    try{
      const record:TimerRecord={id:crypto.randomUUID(),date:new Date().toISOString(),mode,seconds:Math.max(0,Math.floor(displayMs/1000)),plannedSeconds:Number.isFinite(totalSec)?totalSec:null,intervalSeconds:mode==='emom'?emomInterval:undefined,rounds:mode==='emom'?emomRounds:mode==='tabata'?tabRounds:undefined,workSeconds:mode==='tabata'?tabWork:undefined,restSeconds:mode==='tabata'?tabRest:undefined};
      await updateSettings({timerHistory:[record,...history].slice(0,100)});setSaved(true);
    }catch{setSaveError('Не удалось сохранить результат. Повторите попытку.');}finally{setSaving(false);}
  }
  function toJournal(){
    const elapsed=Math.max(0,Math.floor(displayMs/1000));
    const format=mode==='fortime'?'ForTime':mode==='amrap'?'AMRAP':mode==='emom'?'EMOM':'Other';
    navigate('/log?timerFormat='+format+'&timerSeconds='+elapsed+'&timerMode='+mode);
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
    phaseLabel = status==='done'?'Готово':`Раунд ${round} / ${emomRounds}`;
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

  const wall=large&&(active||status==='done');
  return (
    <div className={wall?'timer-wall':'flex min-h-[100dvh] flex-col px-4 pb-8 pt-[calc(env(safe-area-inset-top)+14px)]'}>
      <button onClick={() => {if(wall){setLarge(false);return;}if(active&&!confirm("Остановить таймер и выйти?"))return; if(window.history.state?.idx>0)navigate(-1);else navigate("/");}} className={wall?"timer-exit":"screen-back mb-3 flex items-center gap-1 text-[13px] font-semibold text-muted"}>
        <IconChevronLeft size={16} />
        {wall?'Свернуть':'Назад'}
      </button>
      {!wall&&<h1 className="mb-4 text-[22px] font-extrabold text-chalk">Таймер</h1>}
      {!wall&&(active||status==='done')&&<button onClick={()=>setLarge(true)} className="mb-2 rounded-xl bg-surface py-3 text-chalk">На весь экран</button>}

      {!active && status !== 'done' && (
        <div className="mb-5 flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.value}
              onClick={() => setMode(m.value)}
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
      <div className={wall?"timer-face":"my-2 flex flex-col items-center justify-center rounded-3xl bg-surface py-10"}>
        <span
          className={`text-[13px] font-bold uppercase tracking-[0.2em] ${
            accentPhase ? 'text-accent' : sec < 0 ? 'text-accent' : 'text-muted'
          }`}
        >
          {phaseLabel}
        </span>
        <span className={`tabular mt-2 font-extrabold leading-none ${wall?"timer-digits":"text-[72px]"} ${accentPhase ? 'text-accent' : 'text-chalk'}`}>
          {big}
        </span>
        {subline && <span className="mt-2 text-[13px] text-muted">{subline}</span>}{status==="done"&&<span className="mt-2 text-muted">Время: {fmt(sec)}</span>}
      </div>

      {/* Настройки режима */}
      {!active && status !== 'done' && (
        <div className="mt-5">
          {mode === 'amrap' && (
            <Row label="Длительность">
              <Stepper value={amrapMin} onChange={setAmrapMin} min={0} max={99} suffix="мин" />
              <Stepper value={amrapSec} onChange={setAmrapSec} min={0} max={59} step={5} suffix="сек" />
            </Row>
          )}
          {mode === 'emom' && (
            <>
              <Row label="Интервал">
                <Stepper value={emomInterval} onChange={setEmomInterval} min={10} max={300} step={5} suffix="сек" />
              </Row>
              <Row label="Раундов">
                <Stepper value={emomRounds} onChange={setEmomRounds} min={1} max={60} suffix="×" />
              </Row>
            </>
          )}
          {mode === 'tabata' && (
            <>
              <Row label="Работа / отдых">
                <Stepper value={tabWork} onChange={setTabWork} min={5} max={120} step={5} suffix="сек" />
                <Stepper value={tabRest} onChange={setTabRest} min={5} max={120} step={5} suffix="сек" />
              </Row>
              <Row label="Раундов">
                <Stepper value={tabRounds} onChange={setTabRounds} min={1} max={30} suffix="×" />
              </Row>
            </>
          )}

          <button
            onClick={() => setPrepEnabled((v) => !v)}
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

      {status==='idle'&&totalSec===0&&<p role="alert" className="mt-3 text-danger">Укажите длительность больше нуля.</p>}
      {/* Управление */}
      <div className={wall?"timer-controls":"mt-auto flex flex-wrap gap-3 pt-6"}>
        {status === 'idle' && (
          <button
            onClick={start}
            disabled={totalSec===0}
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
        {active && sec>=0 && (
          <button
            onClick={finish}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-[16px] font-extrabold text-board"
          >
            Финиш
          </button>
        )}
        {(active || status === 'done') && (
          <button
            aria-label="Сбросить таймер" onClick={()=>{if((active||(status==="done"&&!saved))&&!confirm("Сбросить таймер без сохранения?"))return;reset();}}
            className="flex items-center justify-center gap-2 rounded-2xl bg-surface px-6 py-4 text-[16px] font-extrabold text-chalk"
          >
            <IconReset size={20} />
          </button>
        )}
      </div>
      {status==='done'&&<div className={wall?'timer-save':'mt-3 flex flex-wrap gap-2'}><button disabled={saved||saving} onClick={()=>void saveResult()} className="flex-1 rounded-xl bg-accent px-3 py-3 font-bold text-board disabled:opacity-60">{saved?'Время сохранено':saving?'Сохранение…':'Только в историю таймера'}</button><button onClick={toJournal} className="flex-1 rounded-xl bg-surface px-3 py-3 font-semibold text-chalk">Записать тренировку</button>{saveError&&<p className="w-full text-danger">{saveError}</p>}</div>}
      {!wall&&status==='idle'&&history.length>0&&<section className="mt-6"><h2 className="mb-3 text-chalk">История таймера</h2>{history.map(r=><div key={r.id} className="mb-2 flex justify-between rounded-xl bg-surface p-3"><div><p className="font-bold uppercase text-chalk">{r.mode==='fortime'?'For Time':r.mode}</p><p className="text-xs text-muted">{new Date(r.date).toLocaleString('ru-RU')}</p></div><div className="flex items-center gap-3"><strong className="tabular text-xl text-chalk">{fmt(r.seconds)}</strong><button aria-label="Удалить замер" className="text-xs text-danger" onClick={()=>{if(confirm("Удалить замер из истории таймера?"))void updateSettings({timerHistory:history.filter(x=>x.id!==r.id)});}}>Удалить</button></div></div>)}</section>}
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

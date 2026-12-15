// Звуковые сигналы таймера через Web Audio API — без внешних файлов,
// работает offline. Контекст создаётся по жесту пользователя (нужно для iOS).

let ctx: AudioContext | null = null;

export function initAudio(): void {
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctor) ctx = new Ctor();
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

/**
 * Громкий резкий сигнал в духе классического электронного таймера/часов.
 * Прямоугольная волна + октава сверху для «пронзительности», быстрый фронт
 * и короткое удержание — звучит как «бип» механического таймера, а не мягкий тон.
 */
export function beep(freq = 880, duration = 0.12, volume = 0.9, type: OscillatorType = 'square'): void {
  if (!ctx) return;
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.connect(ctx.destination);
  const attack = 0.004;
  const release = Math.min(0.05, duration * 0.4);
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(volume, now + attack);
  master.gain.setValueAtTime(volume, now + Math.max(attack, duration - release));
  master.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  const fundamental = ctx.createOscillator();
  fundamental.type = type;
  fundamental.frequency.value = freq;
  fundamental.connect(master);
  fundamental.start(now);
  fundamental.stop(now + duration + 0.02);

  // Октава сверху — добавляет яркости и громкости «как в часах».
  const overtone = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  overtoneGain.gain.value = 0.35;
  overtone.type = 'square';
  overtone.frequency.value = freq * 2;
  overtone.connect(overtoneGain);
  overtoneGain.connect(master);
  overtone.start(now);
  overtone.stop(now + duration + 0.02);
}

/** Громкий «тик» отсчёта — как секундный сигнал классического таймера. */
export function countdownBeep(): void {
  beep(880, 0.14, 1, 'square');
}

/** Сигнал старта/новой минуты — выше и длиннее. */
export function goBeep(): void {
  beep(1320, 0.45, 1, 'square');
}

/** Финальный длинный сигнал. */
export function finalBeep(): void {
  beep(1320, 0.7, 1, 'square');
}

// Wake Lock — не даём экрану гаснуть во время работы таймера.
let wakeLock: WakeLockSentinel | null = null;

let wakeGeneration = 0;
export async function requestWakeLock(): Promise<void> {
  try {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } };
    if (!nav.wakeLock || (wakeLock && !wakeLock.released)) return;
    const generation = ++wakeGeneration;
    const lock = await nav.wakeLock.request('screen');
    if (generation !== wakeGeneration) await lock.release();
    else wakeLock = lock;
  } catch {
    /* not supported / denied — не критично */
  }
}

export function releaseWakeLock(): void {
  wakeGeneration++;
  try {
    void wakeLock?.release();
  } catch {
    /* ignore */
  }
  wakeLock = null;
}

import { defaults, type Mode } from '../store/timerStore';
import type { Scaling, Wod } from '../types';

export type TimerLink = { id: string; name: string; scaling: Scaling; mode: Mode };
export function wodTimer(wod: Wod, scaling: Scaling) {
  const mode =
    wod.format === 'AMRAP'
      ? 'amrap'
      : wod.format === 'EMOM'
        ? 'emom'
        : ['ForTime', 'RFT', 'Chipper'].includes(wod.format)
          ? 'fortime'
          : null;
  if (!mode) return null;
  const link: TimerLink = { id: wod.id, name: wod.name, scaling, mode };
  const config = { ...defaults, mode } as typeof defaults;
  const match = wod.description
    .trim()
    .match(/^(AMRAP|EMOM)\s+(\d{1,2})\s*(?:мин(?:ут[аы]?)?|min(?:utes?)?)(?=\s|[.:,]|$)/i);
  const minutes = match?.[1].toLowerCase() === mode ? Number(match[2]) : 0;
  let manual = false;
  if (mode === 'amrap' && minutes > 0) config.amrapMin = minutes;
  else if (mode === 'emom' && minutes > 0 && minutes <= 60) config.emomRounds = minutes;
  else if (mode !== 'fortime') manual = true;
  return { link, config, manual };
}

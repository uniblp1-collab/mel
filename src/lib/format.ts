import type { Result, ResultType } from '../types';

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function parseTime(input: string): number | undefined {
  const parts = input.split(':').map((p) => Number(p.trim()));
  if (parts.some((p) => Number.isNaN(p))) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return undefined;
}

export function formatResult(result: Result, resultType: ResultType): string {
  switch (resultType) {
    case 'time':
      return result.timeSeconds != null ? formatTime(result.timeSeconds) : '—';
    case 'rounds_reps':
      if (result.rounds == null) return '—';
      return result.reps ? `${result.rounds}+${result.reps}` : `${result.rounds}`;
    case 'weight_reps':
      if (result.weightKg == null) return '—';
      return result.reps ? `${result.weightKg} кг × ${result.reps}` : `${result.weightKg} кг`;
    case 'emom_minutes':
      if (!result.emomMinutes) return '—';
      return Number.isInteger(result.emomMinutes) ? result.emomMinutes+' мин' : formatTime(Math.round(result.emomMinutes * 60));
    case 'max_reps':
      return result.reps != null ? `${result.reps} повт.` : '—';
    default:
      return '—';
  }
}

export function kgToLb(kg: number): number {
  return Math.round((kg / 0.453592) * 10) / 10;
}

export function lbToKg(lbVal: number): number {
  return Math.round(lbVal * 0.453592 * 10) / 10;
}

export function formatWeight(kg: number, units: 'kg' | 'lb'): string {
  if (units === 'lb') return `${kgToLb(kg)} lb`;
  return `${kg} кг`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function todayISO(): string {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

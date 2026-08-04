import type { Reminder } from '../types';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function dtUTC(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function dtDate(iso: string): string {
  // yyyy-MM-dd -> yyyyMMdd
  return iso.replace(/-/g, '');
}

function esc(s: string): string {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** Валидный .ics: VERSION/PRODID/UID/DTSTAMP, CRLF, экранирование, событие на весь день. */
export function buildICS(reminder: Reminder): string {
  const uid = `${reminder.id}@mel`; // стабильный UID — повторный экспорт не плодит дубли
  const descParts: string[] = [];
  if (reminder.notes) descParts.push(reminder.notes);
  if (reminder.amount != null) descParts.push(`Сумма: ${reminder.amount} ${reminder.currency ?? 'RUB'}`);
  const description = descParts.join('. ');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MEL//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtUTC(new Date())}`,
    `DTSTART;VALUE=DATE:${dtDate(reminder.date)}`,
    `SUMMARY:${esc(reminder.title)}`,
    description ? `DESCRIPTION:${esc(description)}` : '',
    reminder.recurrence ? `RRULE:${reminder.recurrence}` : '',
    ...(reminder.notifyDaysBefore > 0
      ? [
          'BEGIN:VALARM',
          `TRIGGER:-P${reminder.notifyDaysBefore}D`,
          'ACTION:DISPLAY',
          `DESCRIPTION:${esc(reminder.title)}`,
          'END:VALARM',
        ]
      : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return lines.join('\r\n');
}

/**
 * Доставка события (iOS-first): системная шторка «Поделиться» → «Календарь»,
 * иначе навигация к blob (Safari предложит импорт), на десктопе — скачивание.
 */
export async function addToCalendar(reminder: Reminder): Promise<void> {
  const ics = buildICS(reminder);
  const filename = `mel-${reminder.type}-${reminder.date}.ics`;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const file = new File([blob], filename, { type: 'text/calendar' });

  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string }) => Promise<void>;
  };

  if (nav.canShare && nav.canShare({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: reminder.title });
      return;
    } catch {
      /* пользователь отменил — падаем в фолбэк */
    }
  }

  const url = URL.createObjectURL(blob);
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.assign(url); // Safari откроет импорт события
  } else {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

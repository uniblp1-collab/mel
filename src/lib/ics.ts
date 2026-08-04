import type { Reminder } from '../types';
import { downloadFile } from './exportImport';

function icsDate(iso: string): string {
  // yyyy-MM-dd -> yyyyMMdd (событие на весь день)
  return iso.replace(/-/g, '');
}

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** Формирует VEVENT c VALARM (3.3) для передачи напоминания в календарь телефона. */
export function buildICS(reminder: Reminder): string {
  const uid = `${reminder.id}@mel`;
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MEL//Workout Journal//RU',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    `DTSTART;VALUE=DATE:${icsDate(reminder.date)}`,
    `SUMMARY:${escapeText(reminder.title)}`,
  ];

  const descParts: string[] = [];
  if (reminder.notes) descParts.push(reminder.notes);
  if (reminder.amount != null) descParts.push(`Сумма: ${reminder.amount} ${reminder.currency ?? 'RUB'}`);
  if (descParts.length) lines.push(`DESCRIPTION:${escapeText(descParts.join('. '))}`);

  if (reminder.recurrence) lines.push(`RRULE:${reminder.recurrence}`);

  // Напоминание за notifyDaysBefore дней.
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(reminder.title)}`,
    `TRIGGER:-PT${Math.max(0, reminder.notifyDaysBefore) * 24}H`,
    'END:VALARM',
  );

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadICS(reminder: Reminder): void {
  const filename = `mel-${reminder.type}-${reminder.date}.ics`;
  downloadFile(filename, buildICS(reminder), 'text/calendar');
}

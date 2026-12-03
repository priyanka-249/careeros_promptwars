// Calendar export (RFC 5545 iCalendar). Pure: the caller passes `today`, so output is deterministic
// and testable. Students plan in Google Calendar or their phone, so the week's tasks, the check-in
// day, upcoming exams and real deadlines go where they already look.

import { addDays } from './date';
import type { Week } from './types';

export interface CalendarDeadline {
  id: string;
  title: string;
  org: string;
  date: string; // ISO date
  url: string;
}

const KIND_LABEL = { learn: 'Learn', build: 'Build', apply: 'Apply' } as const;

/** Escape TEXT values: backslash, semicolon, comma and newlines (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Fold lines longer than 75 octets with CRLF + space (RFC 5545 §3.1), never splitting a character. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compact = (iso: string) => iso.replace(/-/g, '');

function allDayEvent(opts: {
  uid: string;
  stamp: string;
  start: string;
  end: string;
  summary: string;
  description: string;
  url?: string;
  alarmDays?: number;
}): string[] {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${opts.uid}@careeros`,
    `DTSTAMP:${compact(opts.stamp)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(opts.start)}`,
    `DTEND;VALUE=DATE:${compact(opts.end)}`,
    `SUMMARY:${escapeText(opts.summary)}`,
    `DESCRIPTION:${escapeText(opts.description)}`,
    'TRANSP:TRANSPARENT',
  ];
  if (opts.url) lines.push(`URL:${opts.url}`);
  if (opts.alarmDays) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:-P${opts.alarmDays}D`, `DESCRIPTION:${escapeText(opts.summary)}`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

/**
 * The current week as an .ics file: one all-day event per open task across the week, the
 * check-in day, each upcoming exam and each one-off deadline (with a reminder 2 days before).
 * Only https links from our own data are included; nothing typed by the student is exported.
 */
export function buildCalendar(week: Week, deadlines: CalendarDeadline[], examDates: string[], today: string): string {
  const weekEnd = addDays(week.start, 7);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareerOS//Weekly plan//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:CareerOS',
  ];

  for (const t of week.tasks) {
    if (t.status === 'done') continue;
    lines.push(
      ...allDayEvent({
        uid: `w${week.index}-${t.id}`,
        stamp: today,
        start: week.start,
        end: weekEnd,
        summary: `${KIND_LABEL[t.kind]}: ${t.title} (${t.hours} h)`,
        description: `${t.reason}. Planned by CareerOS for week ${week.index}.`,
      }),
    );
  }

  lines.push(
    ...allDayEvent({
      uid: `w${week.index}-checkin`,
      stamp: today,
      start: weekEnd,
      end: addDays(weekEnd, 1),
      summary: 'CareerOS weekly check-in',
      description: 'Tick what you finished. CareerOS will plan next week around it.',
    }),
  );

  for (const date of examDates) {
    if (date < today) continue;
    lines.push(
      ...allDayEvent({
        uid: `exam-${date}`,
        stamp: today,
        start: date,
        end: addDays(date, 1),
        summary: 'Exam',
        description: 'Added in CareerOS. That week is planned as an exam week.',
      }),
    );
  }

  for (const d of deadlines) {
    if (d.date < today) continue;
    lines.push(
      ...allDayEvent({
        uid: `deadline-${d.id}`,
        stamp: today,
        start: d.date,
        end: addDays(d.date, 1),
        summary: `Deadline: ${d.title}`,
        description: `${d.org}. Sample listing: check dates on the official site.`,
        url: /^https:\/\//.test(d.url) ? d.url : undefined,
        alarmDays: 2,
      }),
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

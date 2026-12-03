import { describe, expect, it } from 'vitest';
import { buildCalendar, escapeText, foldLine } from '../../src/core/calendar';
import type { Task, Week } from '../../src/core/types';

const task = (over: Partial<Task>): Task => ({
  id: 't1',
  kind: 'learn',
  refId: 'js',
  title: 'Learn JavaScript',
  hours: 3,
  status: 'todo',
  reason: 'Your biggest ready gap',
  carriedOver: 0,
  ...over,
});

const week: Week = {
  index: 3,
  start: '2026-12-04',
  tasks: [task({}), task({ id: 't2', kind: 'build', title: 'Notes app, milestone 2', status: 'done' })],
  checkedIn: false,
  completion: 0,
  capacity: 7,
};

const deadline = { id: 'nptel', title: 'NPTEL enrolment', org: 'NPTEL', date: '2026-12-10', url: 'https://nptel.ac.in' };

describe('calendar export', () => {
  const ics = buildCalendar(week, [deadline], ['2026-12-21', '2026-11-01'], '2026-12-04');
  const lines = ics.split('\r\n');

  it('is a well-formed calendar with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(ics.match(/END:VEVENT/g)?.length);
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  it('adds open tasks across the week and skips finished ones', () => {
    expect(ics).toContain('SUMMARY:Learn: Learn JavaScript (3 h)');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261204');
    expect(ics).toContain('DTEND;VALUE=DATE:20261211');
    expect(ics).not.toContain('Notes app');
  });

  it('adds the check-in day, future exams only and deadlines with a 2-day reminder', () => {
    expect(ics).toContain('SUMMARY:CareerOS weekly check-in');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261221');
    expect(ics).not.toContain('20261101');
    expect(ics).toContain('SUMMARY:Deadline: NPTEL enrolment');
    expect(ics).toContain('TRIGGER:-P2D');
    expect(ics).toContain('URL:https://nptel.ac.in');
  });

  it('gives every event a stable unique id', () => {
    const uids = lines.filter((l) => l.startsWith('UID:'));
    expect(new Set(uids).size).toBe(uids.length);
    expect(buildCalendar(week, [deadline], [], '2026-12-04')).toBe(buildCalendar(week, [deadline], [], '2026-12-04'));
  });

  it('drops non-https links and past deadlines', () => {
    const out = buildCalendar(
      week,
      [
        { ...deadline, url: 'javascript:alert(1)' },
        { ...deadline, id: 'old', date: '2026-01-01' },
      ],
      [],
      '2026-12-04',
    );
    expect(out).not.toContain('URL:');
    expect(out).not.toContain('deadline-old');
  });

  it('escapes special characters so text cannot inject properties', () => {
    expect(escapeText('a,b;c\\d\nEND:VCALENDAR')).toBe('a\\,b\\;c\\\\d\\nEND:VCALENDAR');
  });

  it('folds long lines at 75 octets without splitting characters', () => {
    const long = 'SUMMARY:' + 'é'.repeat(80);
    const folded = foldLine(long).split('\r\n');
    expect(folded.length).toBeGreaterThan(1);
    for (const part of folded) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(long);
  });
});

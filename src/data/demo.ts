// The seeded demo student from docs/seed-content.md ("?demo=1").
// Weeks 1 and 2 are history; week 3 is planned live by buildWeek (see the golden test).

import type { AppState, Task } from '../core/types';

export const DEMO_TODAY = '2026-12-04';

function task(
  id: string,
  kind: Task['kind'],
  refId: string,
  title: string,
  hours: number,
  status: Task['status'],
  reason: string,
  carriedOver = 0,
): Task {
  return { id, kind, refId, title, hours, status, carriedOver, reason };
}

export function demoState(): AppState {
  return {
    version: 1,
    profile: {
      name: 'Ananya',
      year: 2,
      branch: 'CSE',
      hoursPerWeek: 6,
      interests: { visual: 0.9, systems: 0.4, data: 0.3, hardware: 0, security: 0.1, people: 0.6 },
      values: ['creativity', 'earning'],
      skills: { html: 2, css: 2, js: 1, python: 1, c: 2, git: 1, sql: 0, dsa: 1 },
    },
    targetRoleId: 'frontend',
    activeProjectId: 'notes-app',
    nextMilestone: 1,
    finishedProjects: [],
    loadFactor: 1.1,
    weeks: [
      {
        index: 1,
        start: '2026-11-20',
        capacity: 6,
        checkedIn: true,
        completion: 0.67,
        tasks: [
          task(
            'w1-build-notes-app#0',
            'build',
            'notes-app#0',
            'Build: Layout and styling',
            3,
            'done',
            'Next step in your project, Personal notes app with search',
          ),
          task('w1-learn-html', 'learn', 'html', 'Learn HTML', 1, 'done', 'Quick win before CSS'),
          task('w1-learn-css', 'learn', 'css', 'Learn CSS', 2, 'missed', 'Next ready skill for Frontend Developer'),
        ],
      },
      {
        index: 2,
        start: '2026-11-27',
        capacity: 6,
        checkedIn: true,
        completion: 1,
        tasks: [
          task('w2-learn-css', 'learn', 'css', 'Learn CSS', 2, 'done', 'Carried over from last week', 1),
          task('w2-learn-js', 'learn', 'js', 'Learn JavaScript', 3, 'done', 'Biggest gap for Frontend Developer'),
          task(
            'w2-apply-gdg-event',
            'apply',
            'gdg-event',
            'Apply: GDG community tech event, Hyderabad',
            1,
            'done',
            "Closes in 18 days and you're eligible",
          ),
        ],
      },
    ],
    savedOpportunities: ['h2s-hack'],
    freezesLeft: 1,
    completionLog: ['2026-11-21', '2026-11-24', '2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02'],
    // Ananya proved HTML and CSS with quizzes, and has answered the daily question 3 days running.
    verified: { html: '2026-11-22', css: '2026-11-29' },
    quizLog: [
      { skillId: 'html', date: '2026-11-22', score: 5, total: 5 },
      { skillId: 'js', date: '2026-11-30', score: 3, total: 5 },
      { skillId: 'css', date: '2026-11-29', score: 4, total: 5 },
    ],
    dailyLog: [
      { date: '2026-12-01', correct: true },
      { date: '2026-12-02', correct: false },
      { date: '2026-12-03', correct: true },
    ],
    aiCache: {},
    // An exam two weeks out: the second simulated check-in suggests an exam week.
    examDates: ['2026-12-21'],
    settings: { motion: 'system', textSize: 'normal' },
  };
}

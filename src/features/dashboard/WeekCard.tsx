import { useMemo, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { setTaskDone } from '../../core/checkin';
import { explainRequest, profileSummary } from '../../core/explain';
import { findRole } from '../../core/lookup';
import { catalog } from '../../data';
import { AiBlock, useExplanation } from '../../ui/AiText';
import { BookOpen, Hammer, PaperPlaneTilt } from '../../ui/icons';
import type { Task, Week } from '../../core/types';

const KIND = {
  learn: { label: 'Learn', Icon: BookOpen },
  build: { label: 'Build', Icon: Hammer },
  apply: { label: 'Apply', Icon: PaperPlaneTilt },
} as const;

function TaskRow({ task, editable }: { task: Task; editable: boolean }) {
  const { state, update, today } = useApp();
  const [open, setOpen] = useState(false);
  const role = findRole(catalog, state.targetRoleId);
  const req = useMemo(
    () => explainRequest(task.kind === 'apply' ? 'opportunity' : 'task', profileSummary(state.profile!, role), { id: task.id, title: task.title }, [task.reason]),
    [task, state.profile, role],
  );
  const { result, loading, load } = useExplanation(req);
  const done = task.status === 'done';
  const whyId = `why-${task.id}`;
  const { label, Icon } = KIND[task.kind];

  return (
    <li className={`task${done ? ' task--done' : ''}`}>
      <div className="task__row">
        <label className="task__check">
          <input
            type="checkbox"
            className="check"
            checked={done}
            disabled={!editable}
            onChange={(e) => update((s) => setTaskDone(s, task.id, e.target.checked, today))}
          />
          <span className="task__title">{task.title}</span>
        </label>
        <span className="task__meta">
          <span className="kind">
            <Icon size={15} aria-hidden="true" />
            {label}
          </span>
          <span className="task__hours">{task.hours} h</span>
          <button
            type="button"
            className="link-btn"
            aria-expanded={open}
            aria-controls={whyId}
            onClick={() => {
              setOpen(!open);
              if (!open) void load();
            }}
          >
            Why?
            <span className="visually-hidden"> {task.title}</span>
          </button>
        </span>
      </div>
      {open && (
        <div className="task__why" id={whyId}>
          <p>
            {task.reason}
            {task.carriedOver > 0 && `. Carried over ${task.carriedOver === 1 ? 'once' : `${task.carriedOver} times`}.`}
          </p>
          <AiBlock result={result} loading={loading} />
        </div>
      )}
    </li>
  );
}

export function WeekCard({ week, className = '' }: { week: Week; className?: string }) {
  const planned = week.tasks.reduce((n, t) => n + t.hours, 0);
  const doneHours = week.tasks.filter((t) => t.status === 'done').reduce((n, t) => n + t.hours, 0);
  const pct = planned ? Math.round((doneHours / planned) * 100) : 0;
  return (
    <section className={`card ${className}`} aria-labelledby="week-title">
      <div className="card__head">
        <h2 id="week-title" className="card-title">
          This week
          {week.exam && <span className="chip chip--ember">Exam week</span>}
        </h2>
        <span className="week-meter" aria-label={`${doneHours} of ${planned} hours done`}>
          <span className="mono">{doneHours}</span>
          <span className="faint">/ {planned} h done</span>
        </span>
      </div>
      <div className="week-bar" aria-hidden="true">
        <div className="week-bar__fill" style={{ width: `${pct}%` }} />
      </div>
      {week.tasks.length === 0 ? (
        <p className="muted">Nothing fits this week. Try more hours in Settings, or change your goal.</p>
      ) : (
        <ul className="tasks">
          {week.tasks.map((t) => (
            <TaskRow key={t.id} task={t} editable={!week.checkedIn} />
          ))}
        </ul>
      )}
      <p className="faint" style={{ marginTop: 14 }}>
        Planned for {week.capacity} h. Tick tasks as you go, then check in at the end of the week.
      </p>
    </section>
  );
}

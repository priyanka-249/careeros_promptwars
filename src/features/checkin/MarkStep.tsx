import type { Task, TaskStatus } from '../../core/types';
import { Check } from '../../ui/icons';

const OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'done', label: 'Done' },
  { value: 'partial', label: 'Partly' },
  { value: 'missed', label: 'Missed' },
];

interface MarkStepProps {
  tasks: readonly Task[];
  statuses: Record<string, TaskStatus>;
  onChange: (statuses: Record<string, TaskStatus>) => void;
  /** Share of this week's hours marked done (0–1), shown as a live preview. */
  completion: number;
  onSubmit: () => void;
}

/** Check-in step 1: mark each task Done, Partly or Missed. */
export function MarkStep({ tasks, statuses, onChange, completion, onSubmit }: MarkStepProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      style={{ display: 'grid', gap: 12 }}
    >
      <p className="muted">Be honest: the plan adapts either way, and missed work comes back smaller.</p>
      {tasks.map((t) => (
        <fieldset key={t.id} className="status-group">
          <legend>
            {t.title} · {t.hours} h
          </legend>
          <div className="status-options">
            {OPTIONS.map((o) => (
              <label key={o.value} className="choice">
                <input
                  type="radio"
                  name={`status-${t.id}`}
                  value={o.value}
                  checked={statuses[t.id] === o.value}
                  onChange={() => onChange({ ...statuses, [t.id]: o.value })}
                />
                <span className="choice__mark" aria-hidden="true">
                  <Check size={11} weight="bold" />
                </span>
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <p className="faint" aria-live="polite">
        That's {Math.round(completion * 100)}% of this week's hours{completion >= 0.5 ? ', enough to keep your streak.' : '.'}
      </p>
      <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
        <button type="submit" className="btn btn--primary">
          See next week
        </button>
      </div>
    </form>
  );
}

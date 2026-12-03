import { EXAM_HOURS, type WeekProposal } from '../../core/planner';
import { formatShort } from '../../core/date';
import type { TaskKind } from '../../core/types';
import { Check, Flame, ShuffleSimple } from '../../ui/icons';
import { CountUp } from '../../ui/effects';

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const KIND_LABELS: Record<TaskKind, string> = { learn: 'Learn', build: 'Build', apply: 'Apply' };

interface Streak {
  current: number;
  freezeUsedLastWeek: boolean;
}

interface ReviewStepProps {
  proposal: WeekProposal;
  streak: Streak;
  /** True when accepting this check-in extends the streak (plays the celebration). */
  grew: boolean;
  exam: boolean;
  examDate: string | null;
  onExamChange: (on: boolean) => void;
  canSwap: (taskId: string) => boolean;
  onSwap: (taskId: string) => void;
  onBack: () => void;
  onAccept: () => void;
}

/** The line under the streak count. */
export function streakMessage(streak: Streak): string {
  if (streak.freezeUsedLastWeek) return 'Freeze used. Your streak is safe this week.';
  if (streak.current > 0) return `week${streak.current === 1 ? '' : 's'} in a row`;
  return 'Streak reset. This week is a fresh start.';
}

function StreakBanner({ streak, grew }: { streak: Streak; grew: boolean }) {
  return (
    <div className="celebrate" aria-live="polite">
      {grew && (
        <span className="sparks" aria-hidden="true">
          {SPARKS.map((a, i) => (
            <i key={a} style={{ ['--a' as string]: `${a}deg`, ['--r' as string]: `${60 + (i % 3) * 18}px` }} />
          ))}
        </span>
      )}
      <span className={`flame${grew ? ' flame--burst' : ''}`} aria-hidden="true">
        <Flame size={34} weight="fill" />
      </span>
      <span className="celebrate__num">
        <CountUp value={streak.current} from={grew ? streak.current - 1 : streak.current} />
      </span>
      <p className="muted">{streakMessage(streak)}</p>
    </div>
  );
}

function ExamToggle({ exam, examDate, onChange }: { exam: boolean; examDate: string | null; onChange: (on: boolean) => void }) {
  return (
    <label className="choice exam-toggle">
      <input type="checkbox" checked={exam} onChange={(e) => onChange(e.target.checked)} aria-describedby="exam-hint" />
      <span className="choice__mark" aria-hidden="true">
        <Check size={11} weight="bold" />
      </span>
      <span>
        Exams next week
        <span id="exam-hint" className="exam-toggle__hint">
          {examDate && <>Ticked for you: you have an exam on {formatShort(examDate)}. </>}
          Plan just one {EXAM_HOURS} h task. Your streak is paused, not broken, and your usual load comes back after.
        </span>
      </span>
    </label>
  );
}

/** Check-in step 2: the new streak, an exam-week toggle, what changed, and next week's tasks. */
export function ReviewStep({ proposal, streak, grew, exam, examDate, onExamChange, canSwap, onSwap, onBack, onAccept }: ReviewStepProps) {
  const { week, changes } = proposal;
  const planned = week.tasks.reduce((n, t) => n + t.hours, 0);
  return (
    <>
      <StreakBanner streak={streak} grew={grew} />
      <ExamToggle exam={exam} examDate={examDate} onChange={onExamChange} />
      <section aria-labelledby="changes-title">
        <h3 id="changes-title">What changed and why</h3>
        <ul className="changes" aria-live="polite">
          {changes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="proposal-title">
        <h3 id="proposal-title">
          Week {week.index}, {planned} of {week.capacity} h
        </h3>
        <ul className="proposal">
          {week.tasks.map((t) => (
            <li key={t.id}>
              <span className="kind">{KIND_LABELS[t.kind]}</span>
              <span className="proposal__title">{t.title}</span>
              <span className="task__hours">{t.hours} h</span>
              {canSwap(t.id) && (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => onSwap(t.id)}>
                  <ShuffleSimple size={15} aria-hidden="true" /> Swap<span className="visually-hidden"> {t.title}</span>
                </button>
              )}
              <span className="proposal__reason">{t.reason}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="btn-row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="btn btn--ghost" onClick={onBack}>
          Back
        </button>
        <button type="button" className="btn btn--primary" onClick={onAccept}>
          Accept plan
        </button>
      </div>
    </>
  );
}

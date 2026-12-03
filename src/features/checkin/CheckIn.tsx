import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { buildWeek, EXAM_HOURS, swapTask, weekCompletion, type WeekProposal } from '../../core/planner';
import { acceptWeek, applyCheckIn } from '../../core/checkin';
import { streakInfo } from '../../core/streaks';
import { examInWeek } from '../../core/exams';
import { formatShort } from '../../core/date';
import type { AppState, TaskStatus, Week } from '../../core/types';
import { Check, Flame, ShuffleSimple, X } from '../../ui/icons';
import { CountUp } from '../../ui/effects';

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called after Accept with the skills that levelled up and the new streak. */
  onAccepted: (levelUps: string[]) => void;
}

const OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'done', label: 'Done' },
  { value: 'partial', label: 'Partly' },
  { value: 'missed', label: 'Missed' },
];

/**
 * Accessible check-in dialog (native <dialog>: focus is trapped while open, Esc
 * closes, and focus returns to the trigger). Step 1 marks each task; step 2 shows
 * next week's proposal and what changed. Nothing is saved until Accept.
 */
export function CheckIn({ open, onClose, onAccepted }: Props) {
  const { state, update, today } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<Element | null>(null);
  const week = state.weeks[state.weeks.length - 1] as Week;
  const [statuses, setStatuses] = useState<Record<string, TaskStatus>>({});
  const [step, setStep] = useState<'mark' | 'review'>('mark');
  const [closed, setClosed] = useState<AppState | null>(null);
  const [proposal, setProposal] = useState<WeekProposal | null>(null);
  const [swapped, setSwapped] = useState<Set<string>>(new Set());
  const [exam, setExam] = useState(false);

  const weekRef = useRef(week);
  weekRef.current = week;
  // An exam from the calendar in the week being planned (it starts today) pre-ticks exam week.
  const examDate = examInWeek(state.examDates, today);
  const examRef = useRef(examDate);
  examRef.current = examDate;

  // Open/close the native dialog and reset the flow each time it opens.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      returnTo.current = document.activeElement;
      const tasks = weekRef.current.tasks;
      setStatuses(Object.fromEntries(tasks.map((t) => [t.id, t.status === 'done' ? 'done' : t.status === 'partial' ? 'partial' : 'missed'])));
      setStep('mark');
      setClosed(null);
      setProposal(null);
      setSwapped(new Set());
      setExam(examRef.current !== null);
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onDialogClose = () => {
      onClose();
      if (returnTo.current instanceof HTMLElement) returnTo.current.focus();
    };
    d.addEventListener('close', onDialogClose);
    return () => d.removeEventListener('close', onDialogClose);
  }, [onClose]);

  const preview = useMemo(() => weekCompletion(week.tasks.map((t) => ({ ...t, status: statuses[t.id] ?? 'missed' }))), [week, statuses]);

  function review() {
    const after = applyCheckIn(state, statuses, catalog, today);
    setClosed(after);
    setProposal(buildWeek(after, catalog, today, { exam }));
    setStep('review');
  }

  /** Re-plan next week as an exam week (or back to normal). Swaps start over. */
  function planExam(on: boolean) {
    setExam(on);
    if (!closed) return;
    setProposal(buildWeek(closed, catalog, today, { exam: on }));
    setSwapped(new Set());
  }

  function swap(taskId: string) {
    if (!closed || !proposal) return;
    const next = swapTask(closed, proposal.week, taskId, catalog, today);
    if (next === proposal.week || next.tasks === proposal.week.tasks) return;
    const replacement = next.tasks.find((t) => !proposal.week.tasks.some((p) => p.id === t.id));
    const title = proposal.week.tasks.find((t) => t.id === taskId)?.title;
    setProposal({
      week: next,
      changes: [...proposal.changes, `You swapped "${title}" for "${replacement?.title}".`],
    });
    setSwapped(new Set([...swapped, replacement?.id ?? '']));
  }

  function accept() {
    if (!closed || !proposal) return;
    const before = state.profile?.skills ?? {};
    const after = closed.profile?.skills ?? {};
    const levelUps = Object.keys(after).filter((id) => (after[id] ?? 0) > (before[id] ?? 0));
    update(() => acceptWeek(closed, { ...proposal.week, changes: proposal.changes }));
    onAccepted(levelUps);
    ref.current?.close();
  }

  const nextStreak = closed ? streakInfo(closed.weeks, closed.completionLog, today) : null;
  const grew = !!nextStreak && nextStreak.current > streakInfo(state.weeks, state.completionLog, today).current;
  // Which tasks have a swap candidate: worked out once per proposal, not on every render.
  const swappable = useMemo(() => {
    if (!closed || !proposal) return new Set<string>();
    return new Set(proposal.week.tasks.filter((t) => swapTask(closed, proposal.week, t.id, catalog, today) !== proposal.week).map((t) => t.id));
  }, [closed, proposal, today]);
  const canSwap = (id: string) => swappable.has(id);

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="checkin-title">
      <div className="dialog__body">
        <div className="dialog__head">
          <div>
            <p className="eyebrow">Week {week.index} check-in</p>
            <h2 id="checkin-title">{step === 'mark' ? 'How did this week go?' : "Here's next week"}</h2>
          </div>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => ref.current?.close()} aria-label="Close check-in">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {step === 'mark' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              review();
            }}
            style={{ display: 'grid', gap: 12 }}
          >
            <p className="muted">Be honest: the plan adapts either way, and missed work comes back smaller.</p>
            {week.tasks.map((t) => (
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
                        onChange={() => setStatuses({ ...statuses, [t.id]: o.value })}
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
              That's {Math.round(preview * 100)}% of this week's hours{preview >= 0.5 ? ', enough to keep your streak.' : '.'}
            </p>
            <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn--primary">
                See next week
              </button>
            </div>
          </form>
        )}

        {step === 'review' && proposal && nextStreak && (
          <>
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
                <CountUp value={nextStreak.current} from={grew ? nextStreak.current - 1 : nextStreak.current} />
              </span>
              <p className="muted">
                {nextStreak.freezeUsedLastWeek
                  ? 'Freeze used. Your streak is safe this week.'
                  : nextStreak.current > 0
                    ? `week${nextStreak.current === 1 ? '' : 's'} in a row`
                    : 'Streak reset. This week is a fresh start.'}
              </p>
            </div>
            <label className="choice exam-toggle">
              <input type="checkbox" checked={exam} onChange={(e) => planExam(e.target.checked)} aria-describedby="exam-hint" />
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
            <section aria-labelledby="changes-title">
              <h3 id="changes-title">
                What changed and why
              </h3>
              <ul className="changes" aria-live="polite">
                {proposal.changes.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="proposal-title">
              <h3 id="proposal-title">
                Week {proposal.week.index}, {proposal.week.tasks.reduce((n, t) => n + t.hours, 0)} of {proposal.week.capacity} h
              </h3>
              <ul className="proposal">
                {proposal.week.tasks.map((t) => (
                  <li key={t.id}>
                    <span className="kind">{t.kind === 'learn' ? 'Learn' : t.kind === 'build' ? 'Build' : 'Apply'}</span>
                    <span className="proposal__title">{t.title}</span>
                    <span className="task__hours">{t.hours} h</span>
                    {!swapped.has(t.id) && canSwap(t.id) && (
                      <button type="button" className="btn btn--ghost btn--small" onClick={() => swap(t.id)}>
                        <ShuffleSimple size={15} aria-hidden="true" /> Swap<span className="visually-hidden"> {t.title}</span>
                      </button>
                    )}
                    <span className="proposal__reason">{t.reason}</span>
                  </li>
                ))}
              </ul>
            </section>
            <div className="btn-row" style={{ justifyContent: 'space-between' }}>
              <button type="button" className="btn btn--ghost" onClick={() => setStep('mark')}>
                Back
              </button>
              <button type="button" className="btn btn--primary" onClick={accept}>
                Accept plan
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

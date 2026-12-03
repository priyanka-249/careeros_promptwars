import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { buildWeek, swapTask, weekCompletion, type WeekProposal } from '../../core/planner';
import { acceptWeek, applyCheckIn } from '../../core/checkin';
import { streakInfo } from '../../core/streaks';
import { examInWeek } from '../../core/exams';
import type { AppState, TaskStatus, Week } from '../../core/types';
import { X } from '../../ui/icons';
import { MarkStep } from './MarkStep';
import { ReviewStep } from './ReviewStep';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called after Accept with the skills that levelled up and the new streak. */
  onAccepted: (levelUps: string[]) => void;
}

/** A task still marked "todo" starts as Missed, so the student only ticks what they did. */
function initialStatus(status: TaskStatus): TaskStatus {
  return status === 'done' || status === 'partial' ? status : 'missed';
}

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
      setStatuses(Object.fromEntries(tasks.map((t) => [t.id, initialStatus(t.status)])));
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
    return new Set(
      proposal.week.tasks.filter((t) => swapTask(closed, proposal.week, t.id, catalog, today) !== proposal.week).map((t) => t.id),
    );
  }, [closed, proposal, today]);
  const canSwap = (id: string) => !swapped.has(id) && swappable.has(id);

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
          <MarkStep tasks={week.tasks} statuses={statuses} onChange={setStatuses} completion={preview} onSubmit={review} />
        )}

        {step === 'review' && proposal && nextStreak && (
          <ReviewStep
            proposal={proposal}
            streak={nextStreak}
            grew={grew}
            exam={exam}
            examDate={examDate}
            onExamChange={planExam}
            canSwap={canSwap}
            onSwap={swap}
            onBack={() => setStep('mark')}
            onAccept={accept}
          />
        )}
      </div>
    </dialog>
  );
}

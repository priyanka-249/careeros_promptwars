import { useMemo } from 'react';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { answerDaily, dailyQuestion, dailyStreak } from '../../core/quiz';
import { skillName } from '../../core/lookup';
import { QuestionCard } from '../../ui/QuestionCard';
import { Lightning } from '../../ui/icons';

/** One question a day from the student's skills. Answering keeps a daily streak. */
export function DailyCard({ className = '' }: { className?: string }) {
  const { state, update, today } = useApp();
  const roleId = state.targetRoleId;
  const question = useMemo(() => dailyQuestion(roleId, catalog, questions, today), [roleId, today]);
  const answered = state.dailyLog.find((d) => d.date === today);
  const streak = dailyStreak(state, today);

  if (!question) return null;
  return (
    <section id="daily" className={`card daily ${className}`} aria-labelledby="daily-title">
      <div className="card__head">
        <h2 id="daily-title" className="card-title">
          <Lightning size={18} weight="fill" aria-hidden="true" />
          Question of the day
        </h2>
        <span className="chip chip--ember mono" aria-label={`Daily streak: ${streak} days`}>
          {streak} day{streak === 1 ? '' : 's'}
        </span>
      </div>
      <QuestionCard
        question={question}
        label={skillName(catalog, question.skill)}
        locked={answered ? { correct: answered.correct } : undefined}
        onAnswered={(correct) => update((s) => answerDaily(s, today, correct))}
        after={<p className="faint" style={{ marginTop: 8 }}>A new question unlocks tomorrow.</p>}
      />
    </section>
  );
}

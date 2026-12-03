import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { findSkill, skillName } from '../../core/lookup';
import { applyQuizResult, attemptsToday, gradeQuiz, hasQuiz, pickQuestions, type QuizOutcome } from '../../core/quiz';
import { QuestionCard } from '../../ui/QuestionCard';
import { ArrowRight } from '../../ui/icons';
import { QuizResult } from './QuizResult';

/** CSS class for one progress dot: answered right, answered wrong, current, or still to come. */
function dotClass(given: number | null | undefined, answer: number, current: boolean): string {
  if (given === undefined) return current ? 'is-current' : '';
  return given === answer ? 'is-right' : 'is-wrong';
}

export default function QuizRunner() {
  const { skillId = '' } = useParams();
  const { state, update, today, setLevelUps } = useApp();
  // The seed is fixed when an attempt starts. Finishing logs the attempt (which would change a
  // derived seed), and that must not reshuffle the questions already on screen.
  const [seed, setSeed] = useState(() => `${today}:${attemptsToday(state, skillId, today)}`);
  const quizQuestions = useMemo(() => pickQuestions(questions, skillId, seed), [skillId, seed]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);

  if (!hasQuiz(questions, skillId)) return <Navigate to="/practice" replace />;
  const name = skillName(catalog, skillId);
  const question = quizQuestions[index];
  const answeredCurrent = answers[index] !== undefined;
  const isLast = index === quizQuestions.length - 1;

  function finish() {
    const result = applyQuizResult(state, skillId, gradeQuiz(quizQuestions, answers), today);
    update(() => result.state);
    setOutcome(result);
    if (result.levelAfter > result.levelBefore) setLevelUps([skillId]);
  }

  function restart() {
    // `state` already includes the attempt just logged, so this seed differs from the last one.
    setSeed(`${today}:${attemptsToday(state, skillId, today)}`);
    setIndex(0);
    setAnswers([]);
    setOutcome(null);
  }

  if (outcome) {
    return (
      <QuizResult
        name={name}
        outcome={outcome}
        score={gradeQuiz(quizQuestions, answers).score}
        total={quizQuestions.length}
        resources={findSkill(catalog, skillId)?.resources ?? []}
        onRestart={restart}
      />
    );
  }

  return (
    <div className="page">
      <div className="quiz">
        <div className="quiz__top">
          <Link to="/practice" className="link-btn" style={{ paddingLeft: 0 }}>
            ← All quizzes
          </Link>
          <p className="mono faint">
            {String(index + 1).padStart(2, '0')} / {String(quizQuestions.length).padStart(2, '0')}
          </p>
        </div>
        <ol className="quiz__dots" aria-label={`Question ${index + 1} of ${quizQuestions.length}`}>
          {quizQuestions.map((item, i) => (
            <li key={item.id} className={dotClass(answers[i], item.answer, i === index)} aria-hidden="true" />
          ))}
        </ol>
        <h1 className="quiz__title">{name} quiz</h1>
        {question && (
          <div className="card quiz__card" key={question.id}>
            <QuestionCard
              question={question}
              headingLevel="h2"
              onAnswered={(_, choice) => setAnswers((prev) => Object.assign([...prev], { [index]: choice }))}
              after={
                answeredCurrent && (
                  <div className="btn-row" style={{ marginTop: 14 }}>
                    <button type="button" className="btn btn--primary" onClick={isLast ? finish : () => setIndex(index + 1)}>
                      {isLast ? 'See my score' : 'Next question'} <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                )
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

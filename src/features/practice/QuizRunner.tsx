import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, questions } from '../../data';
import { findSkill, LEVEL_LABELS, skillName } from '../../core/lookup';
import { applyQuizResult, attemptsToday, gradeQuiz, hasQuiz, pickQuestions, PASS_SCORE, type QuizOutcome } from '../../core/quiz';
import { QuestionCard } from '../../ui/QuestionCard';
import { CountUp } from '../../ui/effects';
import { ArrowRight, Trophy } from '../../ui/icons';

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

export default function QuizRunner() {
  const { skillId = '' } = useParams();
  const { state, update, today, setLevelUps } = useApp();
  const [attempt, setAttempt] = useState(0);
  const seed = `${today}:${attemptsToday(state, skillId, today) + attempt}`;
  // Keyed on `attempt`, not `seed`, on purpose: finishing logs the attempt, which
  // changes `seed`, and that must not reshuffle the questions already on screen.
  const quizQuestions = useMemo(() => pickQuestions(questions, skillId, seed), [skillId, attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [outcome, setOutcome] = useState<QuizOutcome | null>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (outcome) resultRef.current?.focus();
  }, [outcome]);

  if (!hasQuiz(questions, skillId)) return <Navigate to="/practice" replace />;
  const name = skillName(catalog, skillId);
  const question = quizQuestions[index];
  const answeredCurrent = answers[index] !== undefined;

  function finish(final: (number | null)[]) {
    const result = applyQuizResult(state, skillId, gradeQuiz(quizQuestions, final), today);
    update(() => result.state);
    setOutcome(result);
    if (result.levelAfter > result.levelBefore) setLevelUps([skillId]);
  }

  function restart() {
    setAttempt((a) => a + 1);
    setIndex(0);
    setAnswers([]);
    setOutcome(null);
  }

  if (outcome) {
    const score = gradeQuiz(quizQuestions, answers).score;
    const resources = findSkill(catalog, skillId)?.resources ?? [];
    return (
      <div className="page">
        <section className="quiz-result card" aria-labelledby="result-title">
          {outcome.passed && (
            <span className="sparks" aria-hidden="true">
              {SPARKS.map((a, i) => (
                <i key={a} style={{ ['--a' as string]: `${a}deg`, ['--r' as string]: `${80 + (i % 3) * 26}px` }} />
              ))}
            </span>
          )}
          <span className={`quiz-result__medal${outcome.passed ? ' is-pass' : ''}`} aria-hidden="true">
            <Trophy size={40} weight="fill" />
          </span>
          <p className="quiz-result__score mono">
            <CountUp value={score} from={0} />
            <span>/{quizQuestions.length}</span>
          </p>
          <h1 id="result-title" ref={resultRef} tabIndex={-1} className="quiz-result__title">
            {outcome.passed ? `${name} verified.` : `So close. You need ${PASS_SCORE} to pass.`}
          </h1>
          <p className="muted" aria-live="polite">
            {outcome.passed
              ? outcome.levelAfter > outcome.levelBefore
                ? `${LEVEL_LABELS[outcome.levelBefore]} → ${LEVEL_LABELS[outcome.levelAfter]}. Your plan and constellation have updated.`
                : outcome.onCooldown
                  ? 'Nice. You already levelled this skill up this week, so the level stays the same.'
                  : 'Your level stays the same: quizzes prove up to Comfortable, and Strong comes from building.'
              : 'Nothing is lost. Review the explanations, try a resource, and retake it.'}
          </p>
          {!outcome.passed && resources.length > 0 && (
            <ul className="resources" aria-label={`Free resources for ${name}`} style={{ justifyContent: 'center' }}>
              {resources.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    {r.title}
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="btn-row" style={{ justifyContent: 'center' }}>
            <button type="button" className={`btn${outcome.passed ? '' : ' btn--primary'}`} onClick={restart}>
              {outcome.passed ? 'Take it again' : 'Retake now'}
            </button>
            <Link to="/practice" className={`btn${outcome.passed ? ' btn--primary' : ''}`}>
              More quizzes <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
            </Link>
            <Link to="/home" className="btn btn--ghost">
              Back to my week
            </Link>
          </div>
        </section>
      </div>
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
          {quizQuestions.map((item, i) => {
            const given = answers[i];
            const cls = given === undefined ? (i === index ? 'is-current' : '') : given === item.answer ? 'is-right' : 'is-wrong';
            return <li key={item.id} className={cls} aria-hidden="true" />;
          })}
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
                    {index < quizQuestions.length - 1 ? (
                      <button type="button" className="btn btn--primary" onClick={() => setIndex(index + 1)}>
                        Next question <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
                      </button>
                    ) : (
                      <button type="button" className="btn btn--primary" onClick={() => finish(answers)}>
                        See my score <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
                      </button>
                    )}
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

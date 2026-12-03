import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { LEVEL_LABELS } from '../../core/lookup';
import { PASS_SCORE, type QuizOutcome } from '../../core/quiz';
import type { Resource } from '../../core/types';
import { CountUp } from '../../ui/effects';
import { ArrowRight, Trophy } from '../../ui/icons';

const SPARKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

interface QuizResultProps {
  name: string;
  outcome: QuizOutcome;
  score: number;
  total: number;
  resources: readonly Resource[];
  onRestart: () => void;
}

/** What the result means for the student's level, in one sentence. */
export function resultMessage(outcome: QuizOutcome): string {
  if (!outcome.passed) return 'Nothing is lost. Review the explanations, try a resource, and retake it.';
  if (outcome.levelAfter > outcome.levelBefore) {
    return `${LEVEL_LABELS[outcome.levelBefore]} → ${LEVEL_LABELS[outcome.levelAfter]}. Your plan and constellation have updated.`;
  }
  if (outcome.onCooldown) return 'Nice. You already levelled this skill up this week, so the level stays the same.';
  return 'Your level stays the same: quizzes prove up to Comfortable, and Strong comes from building.';
}

/** The end-of-quiz screen: score, level change, and what to do next. Focuses its heading on mount. */
export function QuizResult({ name, outcome, score, total, resources, onRestart }: QuizResultProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);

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
          <span>/{total}</span>
        </p>
        <h1 id="result-title" ref={titleRef} tabIndex={-1} className="quiz-result__title">
          {outcome.passed ? `${name} verified.` : `So close. You need ${PASS_SCORE} to pass.`}
        </h1>
        <p className="muted" aria-live="polite">
          {resultMessage(outcome)}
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
          <button type="button" className={`btn${outcome.passed ? '' : ' btn--primary'}`} onClick={onRestart}>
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

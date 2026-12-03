import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { ShownQuestion } from '../core/quiz';
import { CheckCircle, XCircle } from './icons';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  question: ShownQuestion;
  /** Called once, when the student checks their answer. */
  onAnswered?: (correct: boolean, choice: number) => void;
  /** Show the question already answered (e.g. today's daily question). */
  locked?: { correct: boolean };
  /** Rendered under the feedback once answered (e.g. a Next button). */
  after?: ReactNode;
  headingLevel?: 'h2' | 'h3';
  label?: string;
}

/**
 * One multiple-choice question: real radio inputs styled as tiles, a Check
 * button, then instant feedback with the reason. Feedback is announced politely.
 */
export function QuestionCard({ question, onAnswered, locked, after, headingLevel = 'h3', label }: Props) {
  const [choice, setChoice] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(!!locked);
  const [error, setError] = useState(false);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const Heading = headingLevel;
  const name = `q-${question.id}`;

  // A new question resets the card.
  const isLocked = !!locked;
  useEffect(() => {
    setChoice(null);
    setRevealed(isLocked);
    setError(false);
  }, [question.id, isLocked]);

  const correct = locked ? locked.correct : choice === question.answer;

  function check(e: FormEvent) {
    e.preventDefault();
    if (revealed) return;
    if (choice === null) {
      setError(true);
      return;
    }
    setRevealed(true);
    onAnswered?.(choice === question.answer, choice);
    requestAnimationFrame(() => feedbackRef.current?.focus());
  }

  return (
    <form className="qcard" onSubmit={check} noValidate>
      <fieldset aria-describedby={revealed ? `${name}-fb` : undefined}>
        <legend className="qcard__legend">
          {label && <span className="qcard__label">{label}</span>}
          <Heading className="qcard__q">{question.q}</Heading>
        </legend>
        <div className="qcard__options">
          {question.options.map((opt, i) => {
            const state = !revealed ? '' : i === question.answer ? ' is-right' : i === choice ? ' is-wrong' : ' is-dim';
            return (
              <label key={i} className={`qopt${state}`}>
                <input
                  type="radio"
                  name={name}
                  checked={choice === i}
                  disabled={revealed}
                  onChange={() => {
                    setChoice(i);
                    setError(false);
                  }}
                />
                <span className="qopt__letter" aria-hidden="true">
                  {LETTERS[i]}
                </span>
                <span className="qopt__text">{opt}</span>
                {revealed && i === question.answer && (
                  <CheckCircle className="qopt__icon" size={20} weight="fill" aria-label="Correct answer" />
                )}
                {revealed && i === choice && i !== question.answer && (
                  <XCircle className="qopt__icon" size={20} weight="fill" aria-label="Your answer" />
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <p className="form-error" role="alert">
          Pick an answer first.
        </p>
      )}

      {!revealed ? (
        <div className="btn-row mt-14">
          <button type="submit" className="btn btn--primary">
            Check answer
          </button>
        </div>
      ) : (
        <div className={`qcard__feedback${correct ? ' is-right' : ' is-wrong'}`}>
          <p id={`${name}-fb`} ref={feedbackRef} tabIndex={-1} aria-live="polite">
            <strong>{correct ? 'Correct.' : locked ? 'Not this time.' : 'Not quite.'}</strong> {question.why}
          </p>
          {after}
        </div>
      )}
    </form>
  );
}

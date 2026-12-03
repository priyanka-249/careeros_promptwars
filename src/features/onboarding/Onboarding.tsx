import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../state/AppContext';
import { defaultState } from '../../state/store';
import { ArrowRight } from '../../ui/icons';
import { initialDraft, profileFrom, STEPS, validateStep, type Draft } from './draft';
import { Step } from './steps';

export default function Onboarding() {
  const { state, update } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => initialDraft(state.profile));
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Move focus to the new heading on each step change (but not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [step]);

  const key = STEPS[step] ?? 'name';
  const isLast = step === STEPS.length - 1;
  const pct = Math.round(((step + 1) / STEPS.length) * 100);

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  function finish() {
    const profile = profileFrom(draft);
    // A fresh profile starts a fresh plan, keeping only the settings.
    update((s) => ({ ...defaultState(), settings: s.settings, profile }));
    navigate('/match');
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const err = validateStep(key, draft);
    if (err) setError(err);
    else if (isLast) finish();
    else setStep(step + 1);
  }

  return (
    <div className="page">
      <form className="wizard" onSubmit={onSubmit} noValidate>
        <div className="wizard__top">
          <p className="eyebrow">Getting to know you</p>
          <p className="mono faint">
            {String(step + 1).padStart(2, '0')} / {STEPS.length}
          </p>
        </div>
        <div
          className="progress"
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div className="progress__bar" style={{ width: `${pct}%` }} />
        </div>

        <fieldset key={key} className="step" aria-labelledby="step-title" aria-describedby={error ? 'step-error' : undefined}>
          <Step stepKey={key} draft={draft} set={set} titleRef={titleRef} invalid={!!error} />
        </fieldset>

        <p id="step-error" className="form-error" role="alert">
          {error}
        </p>

        <div className="wizard__nav">
          <button type="button" className="btn btn--ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
            Back
          </button>
          <button type="submit" className="btn btn--primary">
            {isLast ? 'See my matches' : 'Next'} <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}

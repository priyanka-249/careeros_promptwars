import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog, quiz } from '../../data';
import { BRANCHES, INTERESTS, type Branch, type Interest, type Level, type Profile, type Value, type Year } from '../../core/types';
import { LEVEL_LABELS, skillName } from '../../core/lookup';
import { defaultState } from '../../state/store';
import { ArrowRight, Check } from '../../ui/icons';

type Answers = Record<string, 'a' | 'b'>;

interface Draft {
  name: string;
  year: Year | null;
  branch: Branch | null;
  hours: number;
  answers: Answers;
  values: Value[];
  skills: Record<string, Level>;
}

const STEPS = ['name', 'year', 'branch', 'hours', ...quiz.questions.map((q) => q.id), 'values', 'skills'] as const;

const BRANCH_LABELS: Record<Branch, string> = {
  CSE: 'CSE',
  'CSE-AIML': 'CSE (AI & ML)',
  'CSE-DS': 'CSE (Data Science)',
  IT: 'IT',
  ECE: 'ECE',
  EEE: 'EEE',
  MECH: 'Mechanical',
  CIVIL: 'Civil',
};

/** Each answer adds +1 to its interests; dividing by 3 gives 0–1. */
function interestsFrom(answers: Answers): Record<Interest, number> {
  const out = Object.fromEntries(INTERESTS.map((k) => [k, 0])) as Record<Interest, number>;
  for (const q of quiz.questions) {
    const pick = answers[q.id];
    if (!pick) continue;
    for (const k of q[pick].adds) out[k] += 1;
  }
  for (const k of INTERESTS) out[k] = Math.min(out[k] / 3, 1);
  return out;
}

export default function Onboarding() {
  const { state, update } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => ({
    name: state.profile?.name ?? '',
    year: state.profile?.year ?? null,
    branch: state.profile?.branch ?? null,
    hours: state.profile?.hoursPerWeek ?? 6,
    answers: {},
    values: state.profile?.values ?? [],
    skills: Object.fromEntries(quiz.ratedSkills.map((id) => [id, state.profile?.skills[id] ?? 0])) as Record<string, Level>,
  }));
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [step]);

  const key = STEPS[step] ?? 'name';
  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  function validate(): string | null {
    if (key === 'name') {
      const n = draft.name.trim();
      if (!n) return 'Please enter your first name.';
      if (n.length > 40) return 'Please keep it to 40 characters.';
    }
    if (key === 'year' && !draft.year) return 'Please choose your year.';
    if (key === 'branch' && !draft.branch) return 'Please choose your branch.';
    if (key.startsWith('q') && !draft.answers[key]) return 'Pick the one you would enjoy more. There is no wrong answer.';
    if (key === 'values' && draft.values.length !== 2) return 'Please pick exactly two.';
    return null;
  }

  function finish() {
    const profile: Profile = {
      name: draft.name.trim().split(/\s+/)[0]?.slice(0, 40) ?? '',
      year: draft.year ?? 2,
      branch: draft.branch ?? 'CSE',
      hoursPerWeek: draft.hours,
      interests: interestsFrom(draft.answers),
      values: draft.values,
      skills: draft.skills,
    };
    // A fresh profile starts a fresh plan, keeping only the settings.
    update((s) => ({ ...defaultState(), settings: s.settings, profile }));
    navigate('/match');
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    if (step === STEPS.length - 1) finish();
    else setStep(step + 1);
  }

  const question = quiz.questions.find((q) => q.id === key);
  const pct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="page">
      <form className="wizard" onSubmit={onSubmit} noValidate>
        <div className="wizard__top">
          <p className="eyebrow">Getting to know you</p>
          <p className="mono faint">
            {String(step + 1).padStart(2, '0')} / {STEPS.length}
          </p>
        </div>
        <div className="progress" role="progressbar" aria-label="Onboarding progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="progress__bar" style={{ width: `${pct}%` }} />
        </div>

        <fieldset key={key} className="step" aria-labelledby="step-title" aria-describedby={error ? 'step-error' : undefined}>
          {key === 'name' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                Hi! What's your first name?
              </h1>
              <p className="hint">It stays in this browser. We only use it to greet you.</p>
              <label className="field-label" htmlFor="name">
                First name
              </label>
              <input
                id="name"
                className="text-input"
                autoComplete="given-name"
                maxLength={40}
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
                aria-invalid={!!error}
              />
            </>
          )}

          {key === 'year' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                Which year are you in, {draft.name.trim() || 'friend'}?
              </h1>
              <p className="hint">Opportunities are filtered by year.</p>
              <div className="choices choices--grid" role="radiogroup" aria-labelledby="step-title">
                {([1, 2, 3, 4] as Year[]).map((y) => (
                  <label key={y} className="choice">
                    <input type="radio" name="year" checked={draft.year === y} onChange={() => set({ year: y })} />
                    <span className="choice__mark" aria-hidden="true"><Check size={12} weight="bold" /></span>
                    {['1st', '2nd', '3rd', '4th'][y - 1]} year
                  </label>
                ))}
              </div>
            </>
          )}

          {key === 'branch' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                What's your branch?
              </h1>
              <p className="hint">Some roles fit some branches better, but every path is open.</p>
              <div className="choices choices--grid" role="radiogroup" aria-labelledby="step-title">
                {BRANCHES.map((b) => (
                  <label key={b} className="choice">
                    <input type="radio" name="branch" checked={draft.branch === b} onChange={() => set({ branch: b })} />
                    <span className="choice__mark" aria-hidden="true"><Check size={12} weight="bold" /></span>
                    {BRANCH_LABELS[b]}
                  </label>
                ))}
              </div>
            </>
          )}

          {key === 'hours' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                How many hours a week can you give this?
              </h1>
              <p className="hint">Be honest: a small plan you finish beats a big one you skip. You can change it later.</p>
              <p className="range-value" aria-hidden="true">
                {draft.hours}
                <span>hours a week</span>
              </p>
              <label className="field-label" htmlFor="hours">
                Hours per week
              </label>
              <input
                id="hours"
                className="range"
                type="range"
                min={2}
                max={20}
                step={1}
                value={draft.hours}
                aria-valuetext={`${draft.hours} hours per week`}
                onChange={(e) => set({ hours: Number(e.target.value) })}
              />
            </>
          )}

          {question && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                Would you rather…
              </h1>
              <p className="hint">Go with your gut.</p>
              <div className="choices choices--two choices--versus" role="radiogroup" aria-labelledby="step-title">
                <span className="choice__or" aria-hidden="true">or</span>
                {(['a', 'b'] as const).map((side) => (
                  <label key={side} className="choice choice--big">
                    <input
                      type="radio"
                      name={question.id}
                      checked={draft.answers[question.id] === side}
                      onChange={() => set({ answers: { ...draft.answers, [question.id]: side } })}
                    />
                    <span className="choice__mark" aria-hidden="true"><Check size={12} weight="bold" /></span>
                    {question[side].label}
                  </label>
                ))}
              </div>
            </>
          )}

          {key === 'values' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                Pick the two that matter most to you right now.
              </h1>
              <p className="hint">{draft.values.length} of 2 chosen.</p>
              <div className="choices choices--two">
                {quiz.values.map((v) => {
                  const checked = draft.values.includes(v.id);
                  return (
                    <label key={v.id} className="choice">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && draft.values.length >= 2}
                        onChange={() => set({ values: checked ? draft.values.filter((x) => x !== v.id) : [...draft.values, v.id] })}
                      />
                      <span className="choice__mark choice__mark--square" aria-hidden="true"><Check size={12} weight="bold" /></span>
                      {v.label}
                    </label>
                  );
                })}
              </div>
            </>
          )}

          {key === 'skills' && (
            <>
              <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
                Quick skill check
              </h1>
              <p className="hint">Rough is fine. Anything not listed starts at None.</p>
              {quiz.ratedSkills.map((id) => (
                <fieldset key={id} className="rate-row">
                  <legend>{skillName(catalog, id)}</legend>
                  <div className="rate-chips">
                    {([0, 1, 2, 3] as Level[]).map((lvl) => (
                      <label key={lvl} className="choice">
                        <input
                          type="radio"
                          name={`skill-${id}`}
                          checked={draft.skills[id] === lvl}
                          onChange={() => set({ skills: { ...draft.skills, [id]: lvl } })}
                        />
                        {LEVEL_LABELS[lvl]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </>
          )}
        </fieldset>

        <p id="step-error" className="form-error" role="alert">
          {error}
        </p>

        <div className="wizard__nav">
          <button type="button" className="btn btn--ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
            Back
          </button>
          <button type="submit" className="btn btn--primary">
            {step === STEPS.length - 1 ? 'See my matches' : 'Next'} <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}

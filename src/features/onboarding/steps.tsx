import type { ReactNode, RefObject } from 'react';
import { catalog, quiz } from '../../data';
import { BRANCHES, type Branch, type Level, type Year } from '../../core/types';
import { LEVEL_LABELS, skillName } from '../../core/lookup';
import { Check } from '../../ui/icons';
import type { Draft } from './draft';

/** Props every wizard step receives. */
export interface StepProps {
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
  titleRef: RefObject<HTMLHeadingElement>;
  invalid: boolean;
}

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

const YEAR_LABELS = ['1st', '2nd', '3rd', '4th'];

/** The step's heading (focused when the step changes) and its hint line. */
function StepHeader({ titleRef, title, hint }: { titleRef: StepProps['titleRef']; title: ReactNode; hint: ReactNode }) {
  return (
    <>
      <h1 id="step-title" ref={titleRef} tabIndex={-1} className="legend">
        {title}
      </h1>
      <p className="hint">{hint}</p>
    </>
  );
}

/** The decorative tick shown inside a choice chip. */
function Mark({ square = false }: { square?: boolean }) {
  return (
    <span className={`choice__mark${square ? ' choice__mark--square' : ''}`} aria-hidden="true">
      <Check size={12} weight="bold" />
    </span>
  );
}

export function NameStep({ draft, set, titleRef, invalid }: StepProps) {
  return (
    <>
      <StepHeader titleRef={titleRef} title="Hi! What's your first name?" hint="It stays in this browser. We only use it to greet you." />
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
        aria-invalid={invalid}
      />
    </>
  );
}

export function YearStep({ draft, set, titleRef }: StepProps) {
  return (
    <>
      <StepHeader
        titleRef={titleRef}
        title={`Which year are you in, ${draft.name.trim() || 'friend'}?`}
        hint="Opportunities are filtered by year."
      />
      <div className="choices choices--grid" role="radiogroup" aria-labelledby="step-title">
        {([1, 2, 3, 4] as Year[]).map((y) => (
          <label key={y} className="choice">
            <input type="radio" name="year" checked={draft.year === y} onChange={() => set({ year: y })} />
            <Mark />
            {YEAR_LABELS[y - 1]} year
          </label>
        ))}
      </div>
    </>
  );
}

export function BranchStep({ draft, set, titleRef }: StepProps) {
  return (
    <>
      <StepHeader titleRef={titleRef} title="What's your branch?" hint="Some roles fit some branches better, but every path is open." />
      <div className="choices choices--grid" role="radiogroup" aria-labelledby="step-title">
        {BRANCHES.map((b) => (
          <label key={b} className="choice">
            <input type="radio" name="branch" checked={draft.branch === b} onChange={() => set({ branch: b })} />
            <Mark />
            {BRANCH_LABELS[b]}
          </label>
        ))}
      </div>
    </>
  );
}

export function HoursStep({ draft, set, titleRef }: StepProps) {
  return (
    <>
      <StepHeader
        titleRef={titleRef}
        title="How many hours a week can you give this?"
        hint="Be honest: a small plan you finish beats a big one you skip. You can change it later."
      />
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
  );
}

export function InterestStep({ draft, set, titleRef, questionId }: StepProps & { questionId: string }) {
  const question = quiz.questions.find((q) => q.id === questionId);
  if (!question) return null;
  return (
    <>
      <StepHeader titleRef={titleRef} title="Would you rather…" hint="Go with your gut." />
      <div className="choices choices--two choices--versus" role="radiogroup" aria-labelledby="step-title">
        <span className="choice__or" aria-hidden="true">
          or
        </span>
        {(['a', 'b'] as const).map((side) => (
          <label key={side} className="choice choice--big">
            <input
              type="radio"
              name={question.id}
              checked={draft.answers[question.id] === side}
              onChange={() => set({ answers: { ...draft.answers, [question.id]: side } })}
            />
            <Mark />
            {question[side].label}
          </label>
        ))}
      </div>
    </>
  );
}

export function ValuesStep({ draft, set, titleRef }: StepProps) {
  return (
    <>
      <StepHeader
        titleRef={titleRef}
        title="Pick the two that matter most to you right now."
        hint={`${draft.values.length} of 2 chosen.`}
      />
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
              <Mark square />
              {v.label}
            </label>
          );
        })}
      </div>
    </>
  );
}

export function SkillsStep({ draft, set, titleRef }: StepProps) {
  return (
    <>
      <StepHeader titleRef={titleRef} title="Quick skill check" hint="Rough is fine. Anything not listed starts at None." />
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
  );
}

const FIXED_STEPS = {
  name: NameStep,
  year: YearStep,
  branch: BranchStep,
  hours: HoursStep,
  values: ValuesStep,
  skills: SkillsStep,
} as const;

/** Renders the step for `stepKey`; any other key is an interest question id. */
export function Step({ stepKey, ...props }: StepProps & { stepKey: string }) {
  const Fixed = FIXED_STEPS[stepKey as keyof typeof FIXED_STEPS];
  return Fixed ? <Fixed {...props} /> : <InterestStep {...props} questionId={stepKey} />;
}

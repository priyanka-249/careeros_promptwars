import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../state/AppContext';
import type { MotionPref, TextSize } from '../../core/types';
import { MAX_EXAM_DATES, normalizeExamDates } from '../../core/exams';
import { formatShort, isISODate } from '../../core/date';
import { downloadText } from '../../ui/download';

export default function Settings() {
  const { state, update, demo, resetAll, exitDemo, today } = useApp();
  const [examInput, setExamInput] = useState('');
  const exams = normalizeExamDates(state.examDates, today);
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Move focus to the confirm button when it appears, so keyboard users don't lose their place.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  function exportData() {
    downloadText(`careeros-${demo ? 'demo' : 'data'}.json`, JSON.stringify(state, null, 2), 'application/json');
    setMessage('Your data was downloaded as a JSON file.');
  }

  function addExam(e: FormEvent) {
    e.preventDefault();
    if (!isISODate(examInput) || examInput < today) {
      setMessage('Pick a date from today onwards.');
      return;
    }
    update((s) => ({ ...s, examDates: normalizeExamDates([...s.examDates, examInput], today) }));
    setMessage(`Exam on ${formatShort(examInput)} added.`);
    setExamInput('');
  }

  function removeExam(date: string) {
    update((s) => ({ ...s, examDates: s.examDates.filter((d) => d !== date) }));
    setMessage(`Exam on ${formatShort(date)} removed.`);
  }

  function reset() {
    resetAll();
    setConfirming(false);
    setMessage(demo ? 'The demo was restarted.' : 'All your data was deleted from this browser.');
    if (!demo) navigate('/');
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Your data, your choice</h1>
          <p>Everything CareerOS knows about you lives in this browser. Nothing is stored on a server.</p>
        </div>
      </div>
      <div className="settings">
        <section className="card" aria-labelledby="motion-title">
          <h2 id="motion-title">Motion</h2>
          <p className="muted">Turn off animation and the rotating 3D view. By default this follows your device setting.</p>
          <label htmlFor="motion" className="field-label">
            Animation
          </label>
          <select
            id="motion"
            className="select"
            value={state.settings.motion}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, motion: e.target.value as MotionPref } }))}
          >
            <option value="system">Follow my device</option>
            <option value="reduce">Reduce motion</option>
          </select>
        </section>

        <section className="card" aria-labelledby="text-title">
          <h2 id="text-title">Text size</h2>
          <p className="muted">Make all text bigger. Your browser&apos;s own text size setting is respected too.</p>
          <label htmlFor="text-size" className="field-label">
            Text
          </label>
          <select
            id="text-size"
            className="select"
            value={state.settings.textSize}
            onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, textSize: e.target.value as TextSize } }))}
          >
            <option value="normal">Normal</option>
            <option value="large">Larger</option>
          </select>
        </section>

        <section className="card" aria-labelledby="exams-title">
          <h2 id="exams-title">Exam dates</h2>
          <p className="muted">
            Add your exams once. When a week with an exam comes up, check-in suggests an exam week: one small task, and your streak is
            paused.
          </p>
          <form className="exam-form" onSubmit={addExam}>
            <label htmlFor="exam-date" className="field-label">
              Exam date
            </label>
            <div className="btn-row">
              <input
                id="exam-date"
                type="date"
                className="select"
                min={today}
                value={examInput}
                onChange={(e) => setExamInput(e.target.value)}
              />
              <button type="submit" className="btn" disabled={!examInput || exams.length >= MAX_EXAM_DATES}>
                Add exam
              </button>
            </div>
          </form>
          {exams.length > 0 ? (
            <ul className="exam-list">
              {exams.map((d) => (
                <li key={d}>
                  <span className="mono">{formatShort(d)}</span>
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => removeExam(d)}>
                    Remove<span className="visually-hidden"> exam on {formatShort(d)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="faint">No upcoming exams added.</p>
          )}
        </section>

        <section className="card" aria-labelledby="export-title">
          <h2 id="export-title">Export my data</h2>
          <p className="muted">Download your profile, plan and history as a JSON file.</p>
          <div>
            <button type="button" className="btn" onClick={exportData}>
              Download JSON
            </button>
          </div>
        </section>

        {state.profile && (
          <section className="card" aria-labelledby="redo-title">
            <h2 id="redo-title">Retake the quiz</h2>
            <p className="muted">Start over with new answers. This replaces your current plan.</p>
            <div>
              <button type="button" className="btn" onClick={() => navigate('/start')}>
                Retake the quiz
              </button>
            </div>
          </section>
        )}

        <section className="card" aria-labelledby="reset-title">
          <h2 id="reset-title">{demo ? 'Restart the demo' : 'Reset all data'}</h2>
          <p className="muted">
            {demo
              ? 'Go back to Ananya at week 3. Your own saved data is not touched.'
              : 'Permanently delete your profile, plan and streak from this browser.'}
          </p>
          <div className="btn-row">
            {!confirming ? (
              <button type="button" className="btn btn--danger" onClick={() => setConfirming(true)}>
                {demo ? 'Restart demo' : 'Reset all data'}
              </button>
            ) : (
              <>
                <button type="button" className="btn btn--danger" onClick={reset} ref={confirmRef}>
                  {demo ? 'Yes, restart' : 'Yes, delete everything'}
                </button>
                <button type="button" className="btn btn--ghost" onClick={() => setConfirming(false)}>
                  Cancel
                </button>
              </>
            )}
            {demo && (
              <button type="button" className="btn btn--ghost" onClick={exitDemo}>
                Exit demo
              </button>
            )}
          </div>
        </section>
        <p className="faint" aria-live="polite">
          {message}
        </p>
      </div>
    </div>
  );
}

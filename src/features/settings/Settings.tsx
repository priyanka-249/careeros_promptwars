import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../state/AppContext';
import type { MotionPref } from '../../core/types';

export default function Settings() {
  const { state, update, demo, resetAll, exitDemo } = useApp();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const confirmRef = useRef<HTMLButtonElement>(null);

  // Move focus to the confirm button when it appears, so keyboard users don't lose their place.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careeros-${demo ? 'demo' : 'data'}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMessage('Your data was downloaded as a JSON file.');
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
            {demo ? 'Go back to Ananya at week 3. Your own saved data is not touched.' : 'Permanently delete your profile, plan and streak from this browser.'}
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

import { useState } from 'react';

/** Copies text to the clipboard and says so (politely) to screen readers. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied.');
    } catch {
      setStatus('Copy failed: select the text and copy it by hand.');
    }
  }
  return (
    <span className="copy">
      <button type="button" className="btn btn--ghost btn--small" onClick={() => void copy()}>
        Copy<span className="visually-hidden"> {label}</span>
      </button>
      <span className="faint" role="status">
        {status}
      </span>
    </span>
  );
}

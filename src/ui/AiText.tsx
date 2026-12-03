import { useCallback, useState } from 'react';
import { useApp } from '../state/AppContext';
import { explain, type AiText } from '../api/client';
import { explainCacheKey, type ExplainRequest } from '../core/explain';
import { trimAiCache } from '../state/store';

/**
 * "Why this?" text from Gemini, fetched on first open. Real AI text is cached in
 * state so each explanation is generated once; fallbacks are not cached, so a
 * later visit can still get the AI version. Rendered as plain text only.
 */
export function useExplanation(req: ExplainRequest) {
  const { state, update } = useApp();
  const key = explainCacheKey(req);
  const cached = state.aiCache[key];
  const [local, setLocal] = useState<AiText | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (cached || local || loading) return;
    setLoading(true);
    const res = await explain(req);
    setLoading(false);
    if (res.source === 'ai') update((s) => ({ ...s, aiCache: trimAiCache({ ...s.aiCache, [key]: res.text }) }));
    else setLocal(res);
  }, [cached, local, loading, req, key, update]);

  const result: AiText | null = cached ? { text: cached, source: 'ai' } : local;
  return { result, loading, load };
}

export function AiBlock({ result, loading }: { result: AiText | null; loading: boolean }) {
  return (
    <div className="ai-text" aria-live="polite" aria-busy={loading}>
      {loading ? <span className="faint">Thinking about it…</span> : result?.text}
      {!loading && result && (
        <span className="ai-text__src">
          {result.source === 'ai'
            ? 'Explained by Gemini from the rule reasons. The rules made the decision.'
            : 'AI is offline, so this is built from the rule reasons.'}
        </span>
      )}
    </div>
  );
}

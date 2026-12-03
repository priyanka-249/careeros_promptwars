import { Router } from 'express';
import { hashKey } from '../lib/cache.js';
import type { AiService } from '../lib/gemini.js';
import { coachSchema, explainSchema } from '../lib/schemas.js';
import { coachFallback, coachPrompt, explainFallback, explainPrompt, tidy } from '../lib/prompts.js';

/** POST /explain and /coach: validate the body with zod, then answer via the AI service (cached, with fallback). */
export function aiRouter(ai: AiService): Router {
  const router = Router();

  router.post('/explain', async (req, res) => {
    const parsed = explainSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    const body = parsed.data;
    const result = await ai.run(hashKey(['explain', body]), explainPrompt(body), explainFallback(body), (t) => tidy(t, 70));
    res.json(result);
  });

  router.post('/coach', async (req, res) => {
    const parsed = coachSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    const body = parsed.data;
    const result = await ai.run(hashKey(['coach', body]), coachPrompt(body), coachFallback(body), (t) => tidy(t, 80));
    res.json(result);
  });

  return router;
}

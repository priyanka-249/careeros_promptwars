import { Router } from 'express';
import type { AiService } from '../lib/gemini.js';
import { hashKey } from '../lib/gemini.js';
import { coachSchema, explainSchema } from '../lib/schemas.js';
import { coachPrompt, explainPrompt, fallbackCoach, fallbackExplain, tidy } from '../lib/prompts.js';

export function aiRouter(ai: AiService): Router {
  const router = Router();

  router.post('/explain', async (req, res) => {
    const parsed = explainSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    const body = parsed.data;
    const result = await ai.run(hashKey(['explain', body]), explainPrompt(body), fallbackExplain(body), (t) => tidy(t, 70));
    res.json(result);
  });

  router.post('/coach', async (req, res) => {
    const parsed = coachSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    const body = parsed.data;
    const result = await ai.run(hashKey(['coach', body]), coachPrompt(body), fallbackCoach(body), (t) => tidy(t, 80));
    res.json(result);
  });

  return router;
}

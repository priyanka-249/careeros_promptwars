import { z } from 'zod';

// Every string is capped at 200 chars and every array at 10 items (§11).
const text = (max = 200) => z.string().trim().min(1).max(max);
const list = z.array(text()).max(10);

export const explainSchema = z
  .object({
    kind: z.enum(['role', 'task', 'opportunity']),
    profileSummary: text(),
    item: z.object({ id: text(80), title: text() }).strict(),
    reasons: list,
  })
  .strict();

export const coachSchema = z
  .object({
    name: text(40).optional(),
    week: z.number().int().min(1).max(520),
    completion: z.number().min(0).max(1),
    streak: z.number().int().min(0).max(520),
    changes: list,
    upcoming: list,
  })
  .strict();

export type ExplainBody = z.infer<typeof explainSchema>;
export type CoachBody = z.infer<typeof coachSchema>;

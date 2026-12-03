# CareerOS — Design Spec

> Planning document for PromptWars × InTheLoop (deadline Thu 3 Dec 2026, 10:00 PM).
> Written for planning/design. The app code itself is built in Google Antigravity.
> This is the pre-build plan. Where it differs from the code (for example the final visual design), the README and the code are current.

## 1. Intent

**Student:** a 2nd-year B.Tech student at ACE Engineering College, Hyderabad. They know their branch but not the next step. Their two real problems:

1. **Not knowing what to do.** Which role suits them, which skills to learn, which projects to build, which hackathons and internships to go for.
2. **Knowing but not following through.** Plans pile up, they fall behind, they give up.

**Mission:** a personal AI career companion that understands the student and keeps guiding them, week after week, toward a target role.

**What makes it not a chatbot:** CareerOS keeps a profile and a plan and *makes decisions* every week. Clear, testable rules decide **what** the student does. Gemini explains **why** in plain, personal language. The student stays in control: every plan change is shown as a proposal that they accept.

**Blocks covered (from the problem statement):** 1 Discover (light quiz), 3 Learn and upskill, 4 Build and showcase, 5 Opportunities, connected by 8 AI career agent. Streaks address follow-through.

## 2. Goals, non-goals, anti-goals

**Goals**
- One student's journey works end to end: quiz → role match → skill gap → weekly plan → check-in → plan adapts → streak grows.
- Decisions are explainable: every recommendation shows its reasons.
- A frontend that feels premium: dark glass bento dashboard and a 3D "skill constellation".
- High marks on the judging criteria: code quality, security, efficiency, testing, accessibility, problem fit.

**Non-goals**
- Accounts, login or a database. Data stays in the student's browser.
- Live scraping of hackathon and internship sites.
- Resume builder, mock interviews, job portal.
- An application tracker (only if everything else is done).

**Anti-goals** (failure even if it "works")
- A chat box as the main interface.
- Generic advice that would be the same for every student.
- The app needing a login, or breaking in incognito.
- The Gemini API key reaching the browser or the repo.
- Repo over 10 MB, more than one branch, or 3D that makes the app unusable on a mid-range laptop or phone.

## 3. Constraints

- Code written in Google Antigravity (or AI Studio). Public GitHub repo, **one branch (`main`)**, **< 10 MB**.
- Live app on Cloud Run, opens in incognito without login.
- No secrets in the repo.
- About 30 hours to build, solo.

## 4. Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Antigravity: React + Vite + TypeScript frontend, small Express server, one Cloud Run container | Most control over structure, tests and security; needs terminal and Git | **Chosen** |
| B | AI Studio Build, one-click publish | Fastest, but less control over structure and tests; logic tends to end up mixed into UI | Rejected: weaker on the judging criteria |
| C | A + Firestore / n8n for real reminders | Most impressive, but not feasible in 30 hours | Rejected: out of time |

## 5. Architecture

```
Browser (React + TS)                        Cloud Run container (Node 20)
┌───────────────────────────────┐          ┌──────────────────────────────┐
│ UI (screens, bento, 3D)       │          │ Express                       │
│ core/  ← pure TS rules engine │  fetch   │  GET  /*          static app  │
│   scoring, gap, planner,      │ ───────► │  POST /api/explain            │
│   opportunities, streaks      │          │  POST /api/coach              │
│ state/ ← localStorage (v1)    │ ◄─────── │  GET  /api/health             │
└───────────────────────────────┘   JSON   │  helmet, rate limit, zod      │
                                           │  Gemini SDK (key from env)    │
                                           └──────────────────────────────┘
```

- **All decisions run in the browser** in `src/core/`, as pure functions with no React, DOM or network. That makes them fast, offline-capable and easy to test.
- **The server only does two things:** serves the built app and proxies Gemini, so the key never leaves the server.
- **If Gemini fails or there is no key**, the app still works: every AI text has a deterministic fallback built from the rule reasons.

### Folder layout

```
/
├─ server/
│  ├─ index.ts            express app, helmet, static, routes
│  ├─ routes/ai.ts        /api/explain, /api/coach
│  ├─ lib/gemini.ts       client, timeout, LRU cache, fallback
│  └─ lib/schemas.ts      zod request schemas
├─ src/
│  ├─ core/               PURE logic (no imports from react/dom)
│  │  ├─ types.ts
│  │  ├─ scoring.ts       role match
│  │  ├─ gap.ts           skill gap + learning order
│  │  ├─ planner.ts       weekly plan + adaptation
│  │  ├─ opportunities.ts eligibility + ranking
│  │  ├─ streaks.ts       weekly streak + heatmap data
│  │  └─ date.ts          injectable "today"
│  ├─ data/               roles.json, skills.json, projects.json,
│  │                      opportunities.json, onboarding-quiz.json
│  ├─ state/store.ts      versioned localStorage persistence
│  ├─ api/client.ts       fetch wrappers with timeout
│  ├─ features/           onboarding/, match/, dashboard/, skills/,
│  │                      opportunities/, checkin/, coach/
│  ├─ three/Constellation.tsx   lazy-loaded
│  ├─ ui/                 shared components (Card, Button, Meter…)
│  └─ styles/tokens.css
├─ tests/                 core/*.test.ts, server/*.test.ts
├─ docs/                  this spec + seed content
├─ Dockerfile  .dockerignore  .gitignore  .env.example  README.md
```

### Stack (builder's call where not listed)

React 18, Vite, TypeScript (strict), React Router, Three.js (npm, imported directly; no `@react-three/drei` to keep size down), Express, zod, helmet, express-rate-limit, `@google/genai`, Vitest, supertest. Model name comes from `GEMINI_MODEL`; without it, start with the newest Gemini Flash-Lite model and fail over to other Flash models.

## 6. Data model

```ts
type Level = 0 | 1 | 2 | 3;            // none, basics, comfortable, strong
type Branch = 'CSE' | 'CSE-AIML' | 'CSE-DS' | 'IT' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL';
type Interest = 'visual' | 'systems' | 'data' | 'hardware' | 'security' | 'people';
type Value = 'stability' | 'creativity' | 'impact' | 'earning';

interface Profile {
  name: string;                 // first name only, max 40 chars
  year: 1 | 2 | 3 | 4;
  branch: Branch;
  hoursPerWeek: number;         // 2–20
  interests: Record<Interest, number>;   // 0–1, from quiz
  values: Value[];              // top 2 from quiz
  skills: Record<string, Level>;         // skillId → level
}

interface Role { id; title; blurb; interests: Record<Interest, number>; values: Value[];
  branchFit: Partial<Record<Branch, number>>;  // 0–1, missing = 0.5
  skills: { id: string; need: Level }[]; }

interface Skill { id; name; prereqs: string[]; hoursPerLevel: number;
  resources: { title; url; free: boolean }[]; }

interface Project { id; title; skills: string[]; difficulty: 1|2|3;
  milestones: { title; hours: number }[]; }

interface Opportunity { id; title; org; type: 'hackathon'|'internship'|'contest'|'program'|'course';
  url; deadline: string /* ISO date */ | null; recurring?: 'weekly'|'monthly';
  eligibility: { years: number[]; branches: Branch[] | 'any'; skills: string[] };
  illustrative: true; }

type TaskKind = 'learn' | 'build' | 'apply';
type TaskStatus = 'todo' | 'done' | 'partial' | 'missed';
interface Task { id; kind: TaskKind; refId: string; title; hours: number;
  status: TaskStatus; carriedOver: number; reason: string; }

interface Week { index: number; start: string; tasks: Task[]; checkedIn: boolean;
  completion: number /* 0–1, hours-weighted */; }

interface AppState { version: 1; profile: Profile | null; targetRoleId: string | null;
  activeProjectId: string | null; nextMilestone: number /* 0-based index into active project */;
  finishedProjects: string[]; loadFactor: number /* starts 1.0 */; weeks: Week[];
  savedOpportunities: string[]; freezesLeft: number; completionLog: string[] /* ISO dates */; }
```

## 7. Decision logic (the heart; all in `src/core`, all unit-tested)

### 7.1 Role match: `scoreRoles(profile, roles) → RankedRole[]`

```
score = 0.45 · interestFit   (cosine similarity of interest vectors)
      + 0.20 · headStart     (fraction of role skills where current ≥ need, partial credit level/need)
      + 0.20 · branchFit     (role.branchFit[branch] ?? 0.5)
      + 0.15 · valuesFit     (|profile.values ∩ role.values| / 2)
```
- Return the top 3, each with a 0–100 score and **reasons**: the two biggest contributing factors as plain strings, e.g. "You enjoy building things people see" or "Your ECE background fits embedded work".
- Ties are broken by headStart (a quicker win wins).

### 7.2 Skill gap: `skillGap(profile, role, skills) → GapItem[]`

- For each role skill: `gap = need − current` (keep only gap > 0), `hours = gap × hoursPerLevel`.
- **Ready** = every prereq is at level ≥ 2 (comfortable). This stops "learn React" appearing before JavaScript is solid.
- Order: ready items first; within each group, larger gap first; ties → fewer hours first (a quick win).
- Each item: `{ skillId, current, need, gap, hours, ready }`.

### 7.3 Opportunities: `rankOpportunities(profile, opps, today) → RankedOpp[]`

- **Exclude** if: deadline < today, year not in `eligibility.years`, or branch not allowed.
- `missing` = required skills with level 0. Status: `eligible` (missing = 0), `stretch` (missing = 1), otherwise exclude.
- `daysLeft` = deadline − today. Weekly recurring → next occurrence of `weekday` (today counts as 0); monthly → last day of this month; rolling (`deadline: null`, no `recurring`) → `Infinity`, shown as "Open anytime" and never "urgent".
- Sort: eligible before stretch, then daysLeft ascending.
- Urgency: `≤ 7` days "closing soon", `≤ 21` days "this month". **Only one-off deadlines can be urgent.** Weekly or monthly recurring items come back anyway, so the planner only uses them in the non-urgent slot; otherwise a weekly contest would take the apply slot every week.

### 7.4 Weekly plan: `buildWeek(state, data, today) → Week` (proposal, not saved until accepted)

1. `capacity = round(hoursPerWeek × loadFactor)`, minimum 2 hours.
2. **Carry-overs first:** each task `missed` or `partial` last week:
   - `carriedOver` 0 → carry it as is (`carriedOver` 1).
   - `carriedOver` ≥ 1 → **shrink**: halve the hours (min 1). Learn tasks drop to the next sub-level; build tasks split the milestone. Reason: "Made smaller so it's doable". *Never let work pile up.*
3. Then add candidates **in this order**, each only if it fits the remaining capacity (a task that doesn't fit is skipped, not cut):
   1. **Urgent apply:** the top-ranked opportunity with `daysLeft ≤ 7` (1 h).
   2. **Learn #1:** the top `ready` gap item, `min(hours, 3)` h.
   3. **Build:** the next unfinished milestone of the active project (milestone hours).
   4. **Learn #2:** the next `ready` gap item.
   5. **Non-urgent apply:** the top opportunity with `daysLeft ≤ 21` (1 h), if none was added in step i.

   This order guarantees each week mixes learning *and* building, and deadlines never get missed.
4. **Active project:** chosen once, as the project with the most overlap between its skills and the top 5 gap skills; difficulty ≤ 2 for year ≤ 2. When it is finished, choose the next one the same way, excluding finished projects.
5. At most one task per skill and one per opportunity each week.
6. Every task carries a short deterministic `reason` string (also the Gemini fallback), e.g. "Closes in 6 days and you're eligible", "Biggest gap for Frontend Developer", "Next step in your notes app".

### 7.5 Adaptation at check-in: `applyCheckIn(state, statuses) → state`

- `completion` = hours done (partial counts half) / hours planned.
- `loadFactor`: `≥ 0.8` → +0.1 (max 1.2); `0.5–0.8` → no change; `< 0.5` → −0.25 (min 0.5).
- Done learn tasks raise that skill's level by 1 (max = role need), so the gap and constellation update. Partial learn tasks don't. (A simplification: state it in the README assumptions.)
- Done build tasks advance the project milestone. When the project is finished, pick the next one.
- Then `buildWeek` produces next week's **proposal**. The student sees what changed and why ("You finished 2 of 3, so I kept the load the same and moved the deadline task up") and taps **Accept** or **Swap a task**.

### 7.6 Streaks: `streakInfo(weeks, completionLog, freezesLeft, today)`

- **Weekly streak** (daily is unfair for students in exam season): a week counts if it was checked in **and** `completion ≥ 0.5`.
- **Freeze:** new students start with 1. They earn 1 more after every 4 qualifying weeks, with at most 1 banked. A week that fails uses a freeze automatically if one is available, and the UI says "Freeze used, streak safe". A week with no check-in at all also counts as failed. The planner then treats every task from it as missed.
- **Heatmap:** completion dates over the last 12 weeks → counts per day for a GitHub-style grid.
- Milestone badges at streaks of 2, 4 and 8 weeks.

### 7.7 Demo mode (critical for the live demo)

- `?demo=1` loads a seeded student ("Ananya, 2nd-year CSE, 6 h/week") with two past weeks of history, and fixes `today = 2026-12-04` (full details in `seed-content.md`).
- It shows a **"Simulate next week"** button that advances `today` by 7 days and opens the check-in. Weekly behaviour can't be shown live otherwise.
- `today` is always injected (`src/core/date.ts`), never read inside core functions. That is what makes both demo mode and the tests work.

## 8. Where Gemini is used (block 8, the agent's voice)

| Endpoint | Input (compact JSON, built client-side) | Output | Fallback |
|---|---|---|---|
| `POST /api/explain` | `{ kind: 'role'|'task'|'opportunity', profileSummary, item, reasons[] }` | 2–3 sentence personal "why" | join `reasons[]` |
| `POST /api/coach` | `{ name, week, completion, streak, changes[], upcoming[] }` | weekly coach message, ≤ 80 words, with 1 concrete tip | template sentence from `changes[]` |

- The rules have already decided. The prompt tells Gemini to **explain and encourage, not to change the plan.**
- System prompt: a friendly senior from an Indian engineering college; plain English; no made-up facts, links or dates; refer only to the items given.
- The profile summary is derived (year, branch, top interests, target role). The student's name is optional, and no free text is sent except names of items.
- The server enforces a timeout (8 s), `maxOutputTokens` 200, and an in-memory LRU cache (200 entries, keyed by a hash of the request). The client caches explanations in state, so each is generated once.

## 9. Screens

1. **Landing** `/`: hero headline "From confused to clear, one week at a time.", a live constellation, **Start (2 min)** and **See a demo** (→ `?demo=1`).
2. **Onboarding** `/start`: one question per screen with a progress bar, about 12 steps: name, year, branch, hours per week (slider), 6 interest questions (would-you-rather pairs), values (pick 2), quick skill self-rating (chips 0–3 for about 8 common skills).
3. **Role match** `/match`: 3 glass cards with score ring, top reasons, "Why this?" (Gemini), and **Choose this path**.
4. **Dashboard** `/home`, a bento grid:
   - **This week**: tasks with checkboxes, hours, and a "why?" toggle
   - **Streak**: flame count, freeze indicator, 12-week heatmap
   - **Skill constellation**: the 3D canvas
   - **Coach**: the Gemini weekly message in an `aria-live` region
   - **Closing soon**: the next 3 deadlines with countdown
   - **Skill gap**: bars showing current vs. needed
   - Buttons: **Check in**, **Change goal**, and in demo mode **Simulate next week**
5. **Skills** `/skills`: the skill map as a list or tree with Done / Learning / Next states and resources. This is also the text equivalent of the 3D view.
6. **Opportunities** `/opportunities`: eligible / stretch tabs, filters, countdown, Save. Each card is marked "Sample listing: verify dates on the official site".
7. **Check-in** (modal): mark each task Done / Partly / Missed → see next week's proposal with "what changed and why" → Accept / Swap.
8. **Settings**: export my data (JSON download), reset all data, reduced-motion override.

```
┌──────────── Hi Ananya · Frontend Developer · Week 3 ─────────────┐
│ ┌ THIS WEEK  6h ─────────────────┐ ┌ STREAK ───────┐ ┌ COACH ──┐ │
│ │ ☐ Learn React state     2h why?│ │ 🔥 3 weeks    │ │ "Nice   │ │
│ │ ☐ Build: search in notes 3h    │ │ ░▓▓░▓▓▓░▓▓▓▓  │ │  work…" │ │
│ │ ☐ Apply: CodeChef Starters 1h  │ │ 1 freeze left │ └─────────┘ │
│ └────────────────────────────────┘ └───────────────┘             │
│ ┌ SKILL CONSTELLATION (3D) ──────────────┐ ┌ CLOSING SOON ─────┐ │
│ │        ·  JS ●     ● CSS               │ │ NPTEL enrol   6d  │ │
│ │   React ○   (Frontend Dev)   ● HTML    │ │ Kaggle comp  12d  │ │
│ │        ○ Git      ○ Testing            │ └───────────────────┘ │
│ └────────────────────────────────────────┘ [Check in] [Simulate] │
└───────────────────────────────────────────────────────────────────┘
```

## 10. Visual design

- **Mood:** dark, calm, premium. Deep navy-black background (`#07080d`), glass cards (`rgba(255,255,255,0.04)`, 1px border at `rgba(255,255,255,0.08)`, `backdrop-filter: blur(16px)`), and one warm accent (amber `#ffb547`) for streaks and calls to action, with a cool accent (cyan `#5ee6ff`) for skills. A light theme is a nice-to-have, not required.
- **Type:** "Space Grotesk" for headings and "Inter" for body (Google Fonts, 2 weights each, `display=swap`), or system fonts if Antigravity struggles.
- **Layout:** a bento grid (CSS Grid, 12 columns on desktop, single column under 768 px), 16 px gutters on mobile, no horizontal scroll.
- **Motion:** subtle. Cards lift 2 px on hover, task checks animate, streak flame pulses once on increment. Everything goes through `prefers-reduced-motion`.
- **References** (ideas only, from ui-catalogue; don't copy assets): "Interactive Portfolio with AI Assistant", "Habit Vault Gamified Onboarding", "Dark Mode Habit Tracker" heatmap, "FlowPilot AI Bento Grid", "3D Carousel Card Stack".

### The skill constellation (signature 3D)

- Three.js scene: the target role is a glowing core sphere in the centre. Each role skill is a small sphere on an orbit ring, with the orbit radius by skill group and the brightness by level/need (0 = dim outline, full = bright with glow sprite). Thin lines connect prerequisites.
- Slow auto-rotation and drag to orbit (pointer events, no OrbitControls import needed). Hovering or focusing a node shows a tooltip with its name and level.
- When a learn task is marked done, that node animates from dim to bright. This is the "aha" moment for the demo.
- **Performance:** procedural geometry only (no model files); at most ~40 nodes; shared geometry and materials; `devicePixelRatio` capped at 1.5; render paused when offscreen (IntersectionObserver) or the tab is hidden; dispose on unmount.
- **Loading:** `React.lazy` + dynamic `import('three')` after first paint, so it doesn't block the dashboard. A static SVG placeholder shows while it loads.
- **Accessibility:** the canvas has `role="img"` and an `aria-label` summary ("6 of 10 skills started, React not yet started"), with a "View as list" link to `/skills`. With reduced motion it renders one static frame with no rotation.

## 11. Security

- Gemini key only in the server environment: Cloud Run env var or Secret Manager. `.env` is git-ignored and `.env.example` is committed.
- `helmet` with a strict CSP: `default-src 'self'`; fonts from `fonts.googleapis.com` / `fonts.gstatic.com`; no inline scripts.
- `express.json({ limit: '10kb' })`. zod validates every request with string length caps; invalid requests get 400 with no detail leakage.
- `express-rate-limit`: 20 requests per minute per IP on `/api/*`.
- Model output rendered as **text only** (never `dangerouslySetInnerHTML`), and resource links only come from `data/` (never from model output).
- Prompt injection: only structured item IDs and titles from our own data reach the prompt. The system prompt says to ignore instructions inside data.
- No personal data stored server-side, and no logging of request bodies. The student can export or delete all their data.
- Cloud Run: `--max-instances 2` for cost control; allow unauthenticated access.

## 12. Efficiency

- Rules run client-side in microseconds; no network round trip for decisions.
- Gemini is called only for explanations, and cached on the server (LRU) and the client (state).
- Three.js is code-split and lazy-loaded; the initial JS bundle (without Three) should be < 250 KB gzip.
- The data JSON is bundled (small) — no runtime fetches.
- Docker: multi-stage build, `node:20-alpine`, production deps only.

## 13. Accessibility (target: WCAG 2.1 AA)

- Semantic landmarks (`header`, `nav`, `main`), a skip link, one `h1` per page, and logical heading order.
- Everything reachable and operable by keyboard; visible focus ring (amber, 2 px).
- Contrast ≥ 4.5:1 for text on glass. Check muted text especially.
- Form inputs have labels. Quiz options are real radio buttons styled as cards.
- `aria-live="polite"` for the coach message and check-in results.
- Reduced motion respected everywhere. The 3D view has a text equivalent.
- Touch targets ≥ 44 px. Works at 320 px width and 200% zoom.

## 14. Testing

Vitest, with `today` always injected. Minimum cases:

- **scoring:** an interest-heavy profile ranks the matching role first; branch fit breaks a near-tie; reasons are non-empty; scores lie within 0–100.
- **gap:** no negative gaps; prerequisites ordered before dependants; skills already at need are excluded.
- **opportunities:** past deadline excluded; wrong year or branch excluded; one missing skill → stretch, two → excluded; sorted by daysLeft.
- **planner:** never exceeds capacity; a ≤ 7-day deadline task included first; a missed task carried once and then shrunk; empty gap → build and apply only; **the demo student produces exactly the week-3 plan in `seed-content.md`** (a golden test).
- **adaptation:** loadFactor up at ≥ 0.8 completion, down at < 0.5, clamped to 0.5–1.2; done learn task raises the skill level.
- **streaks:** consecutive qualifying weeks count; a failed week with a freeze keeps the streak; without one it resets; heatmap returns 84 days.
- **store:** load with corrupt or old-version localStorage → safe default.
- **server (supertest):** invalid body → 400; oversized body → 413; Gemini failure → 200 with fallback text; `/api/health` → 200.

`npm test` must pass before every push. Add a GitHub Actions workflow that runs `npm ci && npm test` on push (cheap, and visible to judges).

## 15. Size budget (< 10 MB repo)

- Never commit `node_modules/`, `dist/`, `.env`, screenshots or videos. `.gitignore` is the first file created.
- No images. Icons are inline SVG (or the `lucide-react` icons, tree-shaken). The 3D is procedural.
- Expected repo size: under 1 MB. Check before submitting with `git count-objects -vH` (size-pack) and the GitHub repo page.

## 16. README must include

The chosen vertical (CareerOS, 2nd-year engineering student; blocks 1, 3, 4, 5, 8 + streaks), the problem, the approach and decision logic (a short version of section 7 with the formulas), how it works (architecture diagram), how Gemini is used and kept safe, running locally, tests, deployment, accessibility notes, and **assumptions**:
- opportunity data is curated and illustrative, not live
- data is stored per browser
- skill levels are self-reported
- weekly cadence

## 17. Left to the builder

Exact component breakdown, CSS details, animation timing, copy beyond what's given, and the exact Gemini model version.

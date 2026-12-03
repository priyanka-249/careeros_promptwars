# CareerOS

**A personal AI career companion that turns "I don't know what to do" into a weekly plan, and keeps adapting until the student gets there.**

A 2nd-year B.Tech student answers a 2-minute quiz. CareerOS ranks 11 career roles for them, works out their skill gap, and plans each week: one skill to learn, one project step to build, and the deadline they can't miss, all sized to the hours they actually have. Every week they check in. Missed work comes back smaller instead of piling up, the load adjusts, and a weekly streak keeps them going. **Clear, tested rules decide what to do; Gemini explains why** in plain, personal language. The student accepts every plan change. Beyond the week, CareerOS shows the **whole roadmap** to internship-ready with a date, writes their **LinkedIn headline and resume bullets** from what they actually did, and prepares them to **get selected**: a recruiter checklist, matching internships and interview answers built from their own projects.

> **Live app: https://careeros-promptwars.vercel.app** · try the demo student at [`/home?demo=1`](https://careeros-promptwars.vercel.app/home?demo=1). No sign-up; it works in incognito.

Full design: [`docs/careeros-spec.md`](docs/careeros-spec.md) · seed data: [`docs/seed-content.md`](docs/seed-content.md)

## Status

| Check | Result (verified 3 Dec 2026) |
|---|---|
| Live app | Up: `GET /api/health` → `{"ok":true}` |
| **Gemini AI** | **Working on the live app.** `/api/explain` and `/api/coach` answer with `"source": "ai"` in about 1 s; a repeated question is served from the cache in about 0.6 s |
| Tests | 289 of 289 pass in 34 files; coverage 96% of statements, 86% of branches (rules engine 98%, 100% of lines; server 100%) |
| Typecheck, lint | Clean |
| Dependencies | `npm audit`: 0 vulnerabilities; `@google/genai` 3.7.0, Prettier 3.10.2 |
| Repository | One branch, `main`, which is production |

Try it yourself (the `source` field says whether Gemini or the rule-based fallback wrote the text):

```bash
curl -s https://careeros-promptwars.vercel.app/api/coach \
  -H 'content-type: application/json' \
  -d '{"week":3,"completion":0.67,"streak":2,"changes":["The load stays at 7 h"],"upcoming":["NPTEL enrolment closes in 6 days"]}'
# → {"text":"Hey there! You did well to finish sixty seven percent last week, ...","source":"ai"}
```

In the app, AI text appears in the weekly **coach note** on the dashboard and behind every **why?** button. If Gemini is ever slow or unavailable, the same places show rule-based text, labelled as such, so the app never breaks.

## For reviewers

| Requirement / focus area | Where to look |
|---|---|
| Is the AI working? | [Status](#status): yes, verified live, with a `curl` you can run |
| Chosen vertical | [Vertical and persona](#vertical-and-persona): all 8 blocks, mapped to code |
| Approach and logic | [Approach and decision logic](#approach-and-decision-logic) |
| How the solution works | [How it works](#how-it-works) · [Demo walkthrough](#demo-walkthrough-demo1) |
| Assumptions | [Assumptions](#assumptions) |
| Tech stack | [Tech stack](#tech-stack) |
| Code quality | Pure rules engine in [`src/core/`](src/core), strict TypeScript, ESLint (incl. `jsx-a11y`, no non-null assertions, no stray `console`), Prettier, small focused modules with doc comments, no inline styles, CI on every push |
| Security | [Security](#security) · [How Gemini is used, and kept safe](#how-gemini-is-used-and-kept-safe) |
| Efficiency | [Efficiency](#efficiency) |
| Testing | [Testing](#testing): 289 tests across 34 files: rules, API, static serving, full student journeys in the UI, and axe-core accessibility checks on every screen and dialog; 96% statement coverage (Vitest 5, AST-aware), with floors enforced in CI |
| Accessibility | [Accessibility](#accessibility-target-wcag-21-aa): automated WCAG 2.1 AA checks (axe-core) on all 11 screens plus dialogs, quiz and error states; contrast tested from the design tokens; Windows High Contrast support; larger-text setting |

## Vertical and persona

- **Vertical:** CareerOS, the AI career agent.
- **Persona:** a 2nd-year B.Tech student at ACE Engineering College, Hyderabad. They know their branch but not the next step.
- **All 8 blocks are covered**, each by tested rules in `src/core`:

| Block | Question | Where in CareerOS |
|---|---|---|
| 1 Discover | Where should I start? | 2-minute quiz → 11 roles ranked with reasons, side-by-side comparison (`scoring.ts`) |
| 2 Roadmap | What's next? | This week's plan (`planner.ts`) **and** the full roadmap to internship-ready with a date and a what-if slider (`roadmap.ts`, `/roadmap`) |
| 3 Learn & Upskill | What should I learn? | Skill gap in prerequisite order with free resources, skill quizzes, question of the day (`gap.ts`, `quiz.ts`) |
| 4 Build & Showcase | What can I create? | Projects matched to the gap, milestone by milestone; evidence-only portfolio (`planner.ts`, `portfolio.ts`) |
| 5 Opportunities | Where can I participate? | Hackathons, contests, programs filtered by year, branch and skills, with countdowns (`opportunities.ts`) |
| 6 Professional Identity | How do I present myself? | LinkedIn headline, About text and resume bullets written only from evidence, with Copy buttons (`identity.ts`, Portfolio) |
| 7 Internships & Jobs | How do I get selected? | Selection checklist, matching internships, how selection works, STAR interview answers from the student's own work (`jobs.ts`, `/jobs`) |
| 8 AI Career Agent | Make everything connected | One state drives every block; Gemini explains each decision and writes the weekly coach note; readiness names the biggest lift and links to it |

Plus **streaks**, **exam weeks** and a **calendar export** for follow-through.

## The problem, in the student's words

> "I don't know which role suits me, what to learn first, or which hackathons I'm even eligible for."
>
> "And when I do make a plan, I fall behind in exam week and just… give up."

CareerOS answers both: it decides the next step, and it makes the plan smaller (not bigger) when the student slips.

## Approach and decision logic

All decisions are **pure TypeScript functions** in [`src/core/`](src/core). They don't touch React, the DOM, the network or the clock (`today` is always passed in), and they're unit-tested.

### Role match (`scoring.ts`)

```
score = 0.45 · interestFit   cosine similarity of the quiz interest vector and the role's
      + 0.20 · headStart     mean of min(level / need, 1) over the role's skills
      + 0.20 · branchFit     role.branchFit[branch], default 0.5
      + 0.15 · valuesFit     |student values ∩ role values| / 2
```

The top 3 are shown on a 0–100 scale, each with its two biggest contributing factors as plain reasons. Exact ties go to the bigger head start, since a quicker win wins.

A **side-by-side table** (`factorBreakdown`) then shows how many points each factor gives each of the 3 roles (for example Interests 38/45), with the strongest role in each row highlighted, so the student can see exactly why one role beat another.

### Skill gap (`gap.ts`)

| Rule | Detail |
|---|---|
| Gap | `need − current`, only gaps > 0; `hours = gap × hoursPerLevel` |
| Ready | every prerequisite at level ≥ 2 (so React never comes before JavaScript is solid) |
| Order | ready first → bigger gap first → fewer hours first |

### Opportunities (`opportunities.ts`)

| Rule | Detail |
|---|---|
| Excluded | past deadline, wrong year, wrong branch, or 2+ required skills not started |
| Status | **eligible** (no missing skills) or **stretch** (one missing) |
| Days left | one-off deadline; weekly → next occurrence; monthly → end of month; rolling → "Open anytime" |
| Urgency | ≤ 7 days "closing soon", ≤ 21 days "this month". **Only one-off deadlines can be urgent**, so a weekly contest can't take the apply slot every week |

### Weekly plan (`planner.ts → buildWeek`)

`capacity = max(2, round(hoursPerWeek × loadFactor))`. Tasks are added in this order, each **only if it fits** (a task that doesn't fit is skipped, never cut):

| # | Slot | Hours |
|---|---|---|
| 0 | **Carry-overs** from last week: carried once as is, then **halved** ("Made smaller so it's doable") | as carried |
| 1 | **Urgent apply**: top one-off deadline within 7 days | 1 |
| 2 | **Learn #1**: top ready gap skill | min(hours, 3) |
| 3 | **Build**: next milestone of the active project | milestone |
| 4 | **Learn #2**: next ready gap skill | min(hours, 3) |
| 5 | **Non-urgent apply** (if no apply yet): top item within 21 days, recurring allowed | 1 |

At most one task per skill and per opportunity each week, and an opportunity already applied to is never planned again. Every task carries a deterministic `reason`. `buildWeek` returns a **proposal** plus a `changes` list ("You finished 2 of 3 tasks (57%), so the load stays at 7 h"). Nothing is saved until the student accepts. They can also **swap** any task for the next candidate that fits.

The active project is the one whose skills overlap most with the top 5 gap skills (difficulty ≤ 2 for years 1–2). When it's finished, the next one is picked the same way.

### Exam week (`buildWeek(…, { exam: true })`)

Exams are when students fall behind and give up, so they can say so **before** the week starts (a checkbox at check-in) instead of failing it:

| Rule | Detail |
|---|---|
| Plan | build the normal week, then keep **one** task: a one-off deadline closing within 7 days if there is one (it can't wait), otherwise the first task. Cut it to a **1 h slice** if it's longer |
| Streak | the exam week is **paused**: it neither counts towards the streak nor spends a freeze, even if it's never checked in |
| Load | the load factor is left alone at check-in or lapse, since an exam week says nothing about normal pace |
| After | the next week goes straight back to the usual hours: "Exams are over, so you're back to 7 h." |
| Waiting work | everything else waits ("2 other tasks wait until after exams.") and comes back through the normal gap and project rules |
| Exam calendar | students add exam dates once in Settings (`exams.ts`). When the week being planned contains one, check-in **pre-ticks** exam week and says why ("you have an exam on Mon 21 Dec"); the student can still untick it |

### Portfolio (`portfolio.ts`)

A printable summary built **only from recorded evidence**: quiz-verified skills (with the pass date), finished projects and done milestones, applications marked done, weeks checked in, best streak and tasks done. Self-rated skills are listed separately and labelled as such. Nothing is estimated or invented. "Print or save as PDF" uses the browser's print dialog with a black-on-white print stylesheet, so there's no PDF library.

### Adaptation at check-in (`checkin.ts → applyCheckIn`)

| Completion (hours-weighted, partial = half) | Load factor |
|---|---|
| ≥ 0.8 | +0.1 (max 1.2) |
| 0.5 – 0.8 | unchanged |
| < 0.5 | −0.25 (min 0.5) |

A done learn task raises that skill by 1 level (up to what the role needs), so the gap and the constellation update. A done build task advances the project. A week left open for 14+ days lapses: its open tasks count as missed and carry over.

### Streaks (`streaks.ts`)

| Rule | Detail |
|---|---|
| Counts | a week checked in with completion ≥ 0.5 (weekly, not daily, so exam season isn't punished) |
| Freeze | start with 1; earn 1 per 4 qualifying weeks (max 1 banked); a failed week spends it automatically: "Freeze used. Your streak is safe." |
| No check-in | counts as a failed week |
| Badges | 2, 4 and 8 weeks |
| Heatmap | tasks done per day over the last 84 days |

Freezes are replayed from the week history every time, so they can't drift out of sync.

### Skill quizzes and the daily question (`quiz.ts`)

Self-rated skills are a guess, so students can prove them. The bank in `src/data/skill-questions.json` has 72 questions across 12 skills.

| Rule | Detail |
|---|---|
| Quiz | 5 questions drawn from the skill's bank; options shuffled. All randomness is seeded (skill + date + attempt), so it's testable |
| Pass | 4 of 5 or better: the skill is marked **verified** and rises one level, **up to Comfortable**. Strong comes from building, not quizzes |
| Cooldown | a pass can raise a skill once per 7 days, so it can't be farmed |
| Knock-on | reaching Comfortable makes dependent skills "ready", so passing the JavaScript quiz unlocks React, TypeScript, Testing and APIs in the next plan |
| Daily question | one question a day from the target role's skills, fixed for that date; answering builds a separate daily streak |

### Readiness (`readiness.ts`)

A progress signal, not a job probability. Every part is a plain ratio:

| Part | Weight | Value |
|---|---|---|
| Skills | 40% | levels reached ÷ levels the role needs |
| Projects | 20% | milestones done ÷ milestones in finished + active projects |
| Verified | 15% | quiz-verified role skills ÷ role skills that have a quiz |
| Consistency | 15% | weekly streak ÷ 4 (capped) |
| Opportunities | 10% | applications done ÷ 2 (capped) |

The card also names the **biggest lift**: the part with the most points still to gain, linked to the screen that raises it.

### "I have some free time" (`quickplan.ts`)

Pick 15, 30, 60 or 120 minutes. Cards are added greedily in this order and never exceed the time:

1. An apply task with a one-off deadline in ≤ 7 days (15 min)
2. Today's question, if unanswered (2 min)
3. One skill quiz that could prove a level (10 min)
4. A slice of this week's open learn task (≤ 60 min, with its first free resource)
5. A slice of the open build task (≤ 90 min)
6. Any other open apply task (15 min)

### Roadmap (`roadmap.ts`)

The weekly plan answers "what now?"; the roadmap answers "what's the whole path, and when will I be ready?". It replays the planner's own rules over a simulated profile:

| Rule | Detail |
|---|---|
| Learn steps | one level at a time, in gap order (ready first, bigger gap first); a blocked skill pulls its prerequisite in first ("Comes first: React builds on it") |
| Build steps | the rest of the active project, then projects chosen by `pickProject` until **2** are finished |
| Order | learn and build alternate, as in the weekly plan, so a skill is used soon after it's learned; the last step is applying to internships |
| Weeks | steps are laid onto weeks at the student's real pace (`capacityFor`: hours × load factor); exam weeks from Settings count as 1 h |
| Phases | Next 4 weeks · Months 2 and 3 · After that |
| What-if | a slider recomputes the date at 2–20 h a week ("14 h a week: ready 7 weeks sooner"). It explores only; the plan keeps the real hours |

### Professional identity (`identity.ts`)

| Output | Built from |
|---|---|
| LinkedIn headline | "Aspiring {role} \| {up to 3 proven skills} \| {year} {branch}", at most 120 characters (falls back to role and year) |
| About | year, branch and goal; quiz-proven skills; finished and in-progress projects; best streak (each sentence only if true) |
| Resume bullets | one per project with the skills it uses and the milestones done ("Building a … ; 2 of 4 milestones done"), quizzes passed, tasks and check-ins, applications |
| Make it stronger | what's missing (a finished project, 2 proven skills, one application), each linked to where to fix it |

### Get selected (`jobs.ts`)

| Part | Rule |
|---|---|
| Checklist | a showable project (finished or 2+ milestones) · skills ≥ 70% of the levels the role needs · 2 role skills proven by quiz · resume text ready · 5 practice sessions · 1 application. Each unmet item links to where it's fixed |
| Internships | internship listings that pass the eligibility rules, marked **eligible** or **stretch** with the skill to start first |
| Stages | resume screen → online test → technical interview → HR, each linked to what in CareerOS prepares for it |
| Interview | 3 common questions answered in STAR form from the student's own best project, weekly hours, streak and role choice |

### Calendar export (`calendar.ts`)

Students already live in Google Calendar or their phone's calendar, so **Add to calendar** on the dashboard downloads an `.ics` file (RFC 5545) for the current week:

| Event | When |
|---|---|
| Each open task | all-day, across the week ("Learn: JavaScript (3 h)") |
| Weekly check-in | the day the next week starts |
| Each upcoming exam | all-day on the exam date |
| Each one-off deadline | all-day on the deadline, with a reminder 2 days before |

Text is escaped and lines folded per the spec, every event has a stable UID (so re-importing updates rather than duplicates), and only `https` links from our own data are included. No server and no calendar permissions are needed.

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 18, TypeScript 5.9 (strict), Vite 7, React Router 7, Phosphor Icons |
| Rules engine | Plain TypeScript in [`src/core/`](src/core): pure functions, no framework |
| 3D | Three.js 0.187, lazy-loaded after first paint |
| Back end | Node 22, Express 5, zod 4, helmet 8, express-rate-limit 8 |
| AI | Google Gemini through `@google/genai` 3.7 (Flash-Lite first, automatic failover) |
| Storage | Browser `localStorage` only: no accounts, no database |
| Hosting | Vercel (live: static client on the CDN, `/api` as a function); Dockerfile for Cloud Run |
| Testing | Vitest 5 with V8 coverage, Testing Library, supertest, axe-core, jsdom |
| Tooling | ESLint 9 (`jsx-a11y`, `typescript-eslint`), Prettier 3.10, GitHub Actions CI, CodeQL |

## How it works

```mermaid
flowchart LR
  subgraph Browser["Browser: React 18 + TypeScript"]
    UI["UI: onboarding, match, dashboard,<br/>check-in, practice, 3D constellation"]
    Core["core/: pure rules engine<br/>scoring, gap, planner, check-in,<br/>streaks, quiz, readiness"]
    Store[("state/: versioned<br/>localStorage")]
    UI --> Core
    UI <--> Store
  end
  subgraph Run["Server: Node 22 + Express 5 (Vercel function or Cloud Run)"]
    Static["GET /*<br/>static app"]
    Guard["helmet CSP, rate limit,<br/>10 kB body cap, zod"]
    AI["POST /api/explain<br/>POST /api/coach"]
    Cache[("LRU cache")]
    Guard --> AI
    AI <--> Cache
  end
  Gemini["Gemini API<br/>key in server env only"]
  UI -- "page load" --> Static
  UI -- "derived facts only, JSON" --> Guard
  AI -- "8 s timeout" --> Gemini
  AI -. "on failure: rule-based text" .-> UI
```

- **Decisions run in the browser**, in microseconds, with no network needed.
- **The server does two things:** it serves the built app and proxies Gemini, so the API key never reaches the browser.
- **If Gemini fails or there's no key, the app still works:** every AI text has a deterministic fallback built from the rule reasons, and the UI labels it as rule-based.

### API

| Method | Endpoint | Body | Response |
|---|---|---|---|
| `GET` | `/api/health` | none | `{ "ok": true }` |
| `POST` | `/api/explain` | `{ kind: "role" | "task" | "opportunity", profileSummary, item: { id, title }, reasons[] }` | `{ text, source: "ai" | "fallback" }` |
| `POST` | `/api/coach` | `{ name?, week, completion, streak, changes[], upcoming[] }` | `{ text, source: "ai" | "fallback" }` |

Errors are generic on purpose: **400** `Invalid request` (schema or JSON), **413** `Request too large` (over 10 kB), **429** `Too many requests` (over 20 per minute per IP), **404** for unknown `/api` paths. Every other path serves the app.

### Project structure

```
server/
  index.ts              boot: reads env, starts Express
  app.ts                helmet CSP, rate limit, routes, static files, error handler
  routes/ai.ts          POST /api/explain, POST /api/coach
  lib/gemini.ts         Gemini client with timeout and LRU cache
  lib/schemas.ts        zod request schemas
  lib/prompts.ts        system prompts, prompt builders, output tidying
shared/
  fallbacks.ts          rule-based text used when Gemini is unavailable (browser and server)
src/
  core/                 pure rules engine (no React, DOM, network or clock)
    scoring.ts          role match and side-by-side breakdown
    gap.ts              skill gap and learning order
    opportunities.ts    eligibility, urgency, days left
    planner.ts          weekly plan proposal, swaps and exam weeks
    checkin.ts          accept, tick, check in, adapt, lapse
    streaks.ts          weekly streak, freezes, heatmap
    quiz.ts             skill quizzes and the daily question
    readiness.ts        readiness score and biggest lift
    quickplan.ts        "I have some free time" cards
    explain.ts          rule-based fallback explanations
    exams.ts            exam calendar
    portfolio.ts        evidence-only portfolio summary
    calendar.ts         .ics export of the week, exams and deadlines
    roadmap.ts          full path to internship-ready, with dates
    identity.ts         LinkedIn headline, About and resume bullets from evidence
    jobs.ts             selection checklist, internships, STAR interview answers
    date.ts · lookup.ts · types.ts
  data/                 seed JSON (roles, skills, projects, opportunities,
                        onboarding-quiz, skill-questions) and the demo student
  state/                versioned localStorage store and React context
  api/                  fetch client for /api
  features/             one folder per screen or card (landing, onboarding, match,
                        dashboard, coach, checkin, practice, roadmap, portfolio, jobs,
                        skills, opportunities, settings)
  three/                lazy-loaded 3D constellation and its pure layout model
  ui/                   shared components, icons, file download and pointer/scroll effects
  styles/               index.css imports tokens → base → layout → components
                        → motion → pages/* → overrides, in cascade order
api/index.js            Vercel serverless entry (same Express app, /api only)
vercel.json             Vercel build, rewrites and security headers
tests/
  core/                 one test file per rules module (roadmap and identity-jobs cover blocks 2, 6 and 7)
  data/catalog.test.ts  seed data integrity
  state/store.test.ts   storage migration and corruption handling
  server/api.test.ts    HTTP API with a fake Gemini, security headers
  server/gemini-client.test.ts  model choice, failover and slow-model handling with a fake SDK
  server/models.test.ts model ranking, thinking settings, safe error logging
  server/static.test.ts built-client serving, caching headers and the error handler
  server/logger-cache.test.ts  log levels and the LRU cache
  api/client.test.ts    browser API client: success, errors and fallbacks
  three/scene.test.ts   3D scene builders (no WebGL needed)
  ui/a11y.test.tsx      axe-core WCAG 2.1 A/AA checks on every screen
  ui/a11y-states.test.tsx  axe-core on dialogs, quiz, results and form errors
  ui/contrast.test.ts   WCAG contrast of every text colour on every surface
  ui/flows.test.tsx     feature flows in jsdom (Testing Library)
  ui/journeys.test.tsx  onboarding, check-in, exam week, quiz, lapse and reset end to end
  ui/screens.test.tsx   Settings, Match, heatmap keyboard use and app-state boot
  ui/effects.test.tsx   pointer effects, reveal, count-up and chunk-reload handling
  ui/units.test.ts      small pure helpers behind the screens
  helpers.ts            shared fixtures
```

## How Gemini is used, and kept safe

| Endpoint | Input (compact JSON built client-side) | Output |
|---|---|---|
| `POST /api/explain` | `{ kind, profileSummary, item: {id, title}, reasons[] }` | 2–3 sentence personal "why" |
| `POST /api/coach` | `{ name?, week, completion, streak, changes[], upcoming[] }` | weekly coach note, ≤ 80 words, with 1 tip |

- **The rules have already decided.** The system prompt tells Gemini to explain and encourage, never to change the plan, and never to invent facts, links or dates.
- **Prompt injection:** the app's own client sends only derived facts and item titles from our own data, plus the optional first name; no other text the student types is sent. On the server every field goes into the prompt as a JSON `DATA:` block, and the system prompt treats it as untrusted data and ignores instructions in it. The output is capped at 200 tokens and the word limit, and rendered as plain text, so even a hand-crafted request can only get a short, harmless paragraph back.
- **Limits:** 8 s timeout, `maxOutputTokens: 200`, minimal thinking, output trimmed to the word cap, and a 200-entry in-memory LRU cache keyed by a SHA-256 of the request. The client caches AI text in state, so each explanation is generated once.
- The model is set by `GEMINI_MODEL` and is optional: without it the server picks the newest Flash model this key can use, and it starts with the newest Flash-Lite model (fast and least loaded; plenty for a few sentences). On a 404, quota (429) or server error (500, 502, 503, 504), or if a model takes over 3.5 s, it moves to the next of up to four Flash-Lite and Flash models and remembers the one that answers, so a busy model can't use up the whole 8 s. Failures are logged only as a status and Google's status code (for example `HTTP 429 RESOURCE_EXHAUSTED`), never the error text.

## Security

- `GEMINI_API_KEY` is read only in [`server/lib/gemini.ts`](server/lib/gemini.ts), from the environment (a Vercel environment variable, or Secret Manager on Cloud Run). `.env` is git-ignored; [`.env.example`](.env.example) is committed. Raw Gemini errors are never forwarded, and a test asserts the key never appears in a response.
- `helmet` with a strict CSP: `default-src 'self'`, `script-src 'self'` (no inline scripts), styles and fonts only from `fonts.googleapis.com` / `fonts.gstatic.com`, `frame-ancestors 'none'`.
- `express.json({ limit: '10kb' })` → **413** when exceeded. zod `.strict()` schemas cap every string at 200 chars and every array at 10 items → **400** with a generic message.
- `express-rate-limit`: 20 requests/min per IP on `/api/*` (`trust proxy` set for Cloud Run). The counter is kept in memory, so on Vercel it applies per function instance; for a larger launch, add a Vercel Firewall rate-limit rule or a shared store (for example Redis) as well.
- `Permissions-Policy` denies camera, microphone, geolocation, payment, USB and ad-topic tracking, and `/api` answers are sent with `Cache-Control: no-store`. A test keeps the Vercel headers and the Express headers in step.
- Model output is rendered as **text only**. ESLint forbids `dangerouslySetInnerHTML`. Resource links come only from `src/data`, never from model output.
- No accounts, no server-side storage, no logging of request bodies. Students can export or delete everything from Settings.
- On Vercel, the same CSP and security headers are set in [`vercel.json`](vercel.json) for the static files, and `/api` runs the same Express app with helmet, rate limiting and zod. `.vercelignore` keeps `.env` out of uploads.
- **Automated checks:** CI fails on any high or critical advisory in **any** dependency, test tools included (`npm audit`; currently 0 of any severity). [CodeQL](.github/workflows/codeql.yml) scans the code on every push and weekly. Dependencies are updated by hand rather than by a bot, because the challenge allows only one branch and update bots open a branch per update.

## Efficiency

- The rules engine runs client-side with no round trip. Seed data is bundled JSON (no runtime fetches).
- Routes are code-split. **Initial JS ≈ 90 KB gzip** (app 30 KB, including the question bank, + React 59 KB), well under the 250 KB budget. Three.js (≈ 131 KB gzip) is a separate chunk, loaded after first paint.
- Effects stay cheap: the card spotlight and tilt come from one delegated pointer listener that writes CSS variables once per frame (no React re-renders); grain is a single fixed layer; entry and scroll reveals are CSS animations driven by IntersectionObserver.
- The 3D scene uses procedural geometry only, shared geometries, DPR capped at 1.5, ≤ 40 nodes, and on-demand rendering. It pauses when offscreen (IntersectionObserver) or when the tab is hidden, and disposes everything on unmount.
- Gemini is cached on the server (LRU) and the client (state).
- Docker: multi-stage, `node:22-alpine`, production dependencies only, non-root user.

## Accessibility (target: WCAG 2.1 AA)

- Skip link, `header` / `nav` / `main` landmarks, one `h1` per page, focus moved to `main` on route change, page titles per route.
- Fully keyboard-operable. Quiz options are **real radio and checkbox inputs** styled as cards. The hours input is a labelled range slider. Visible 2 px ember focus ring on every interactive control (text inputs and selects included).
- Check-in uses a native modal `<dialog>`: focus is contained, Esc closes it, and focus returns to the trigger.
- `aria-live="polite"` for the coach message, "why?" explanations and check-in results.
- The heatmap is one tab stop (roving tabindex, arrow keys), each day labelled "Mon 30 Nov: 2 tasks done". Opportunity tabs follow the ARIA tabs pattern.
- The 3D canvas has `role="img"` with a generated summary, mirrored skill buttons for keyboard focus, and a "View as list" link to `/skills`, the full text equivalent.
- **Text size:** body text follows the browser's own font size (no fixed `px`), and **Settings → Text size → Larger** scales every `rem`-based size by 12.5%.
- Reduced motion (system setting **or** the Settings override) stops all animation, tilt and parallax, and renders the constellation as a single static frame.
- Text contrast ≥ 4.5:1 on every surface. Touch targets ≥ 44 px (buttons, tabs, check-in choices and segmented controls). Single-column layout under 768 px with 16 px gutters and no horizontal scroll.
- **Automated checks:** every screen (landing, onboarding, match, dashboard, roadmap, practice, skills, opportunities, portfolio, get selected, settings) is rendered in tests and scanned with **axe-core** against WCAG 2.1 A/AA rules; any violation fails CI. axe can't measure contrast without a layout engine, so [`tests/ui/contrast.test.ts`](tests/ui/contrast.test.ts) checks every text colour token against every surface token (all ≥ 4.5:1) and fails CI if a colour change breaks that. [`tests/ui/a11y-states.test.tsx`](tests/ui/a11y-states.test.tsx) also scans the check-in dialog (both steps), a quiz in progress, the quiz result and onboarding errors. In Windows High Contrast (forced colours) mode, progress bars, skill pips and heatmap days are redrawn with system colours so they stay visible. ESLint's `jsx-a11y` plugin checks JSX on every lint run.

## Testing

```bash
npm test            # vitest: core rules, data, store, server, UI flows and axe accessibility checks
npm run coverage    # the same, with coverage floors (CI runs this)
npm run typecheck && npm run lint && npm run format:check
```

Current status: **289 tests in 34 files pass**. Typecheck, lint and the Prettier check are clean. Coverage over **all** app code (`src/`, `shared/` and `server/`, UI included) is about 96% of statements, 86% of branches, 95% of functions and 98% of lines, as measured by Vitest 5's AST-aware V8 coverage; the rules engine is at 98% of statements and 100% of lines, and the server at 100%. CI fails if coverage drops below the floors in [`vite.config.ts`](vite.config.ts).

- **Golden test:** the demo student on 2026-12-04 produces exactly the week-3 plan from the seed doc (NPTEL 1 h, JavaScript 3 h, notes-app milestone 2 3 h; Git skipped as it doesn't fit).
- Scoring, gap ordering, opportunity eligibility/urgency (recurring never urgent), capacity never exceeded, carry once then shrink, lapsed weeks, swap, load-factor clamps, skill level-ups, project hand-off, freezes and streak resets, the 84-day heatmap, and a store that survives corrupt, old-version or blocked localStorage.
- Quizzes: seeded shuffles keep every option and track the right answer, a pass at 4/5, the Comfortable cap, the 7-day cooldown, fails touching only the log, the daily question fixed per day, and the daily streak. Readiness: weights sum to 1 and the score equals its parts. Quick plan: never over the time, correct priority order. An older save without quiz fields loads intact.
- Exam week: one task of at most 1 h, a closing deadline kept first, otherwise the first task sliced; the streak paused (no freeze spent, even unchecked); the load untouched at check-in and lapse; back to normal hours after. Role comparison: factor points add up to the score, and the strongest role per row is marked (none on a tie).
- Server (supertest, Gemini injected as a fake): health 200, invalid body 400, oversized body 413, malformed JSON 400, Gemini failure → 200 with fallback and no key leak, timeout fallback, caching, rate limiting.
- Exam calendar: valid, unique, future dates only (max 10); the first exam inside a week is found, and dates outside it are ignored. Portfolio: null without a profile, verified and self-rated skills kept apart, only real project progress, only applications marked done. Old saves without exam dates load with an empty list.
- **Roadmap:** every skill gap closed one level at a time with no level skipped; prerequisites first (JavaScript to Comfortable before React and TypeScript); the active project continues from its next milestone, then projects until 2 are done; the last step is applying; weeks never go backwards and the hours always fit; more hours means sooner and fewer means later; exam weeks count as 1 h; a student who already meets the role has only the apply step.
- **Identity and get selected:** headline from role and proven skills within 120 characters; a new student gets no invented bullets or claims; "finished" only for finished projects; a 6-item checklist marked from evidence only; internships only; STAR answers built from the student's own project.
- **Student journeys (jsdom):** onboarding validates each step and lands on ranked matches with only the first name saved; check-in marks the week, shows what changed, and Accept starts the next week; ticking exam week shrinks the plan to one task; a 5/5 JavaScript quiz verifies the skill and raises its level; a week left open 14+ days lapses with a notice; Reset deletes the profile and the demo copy after a confirm step that takes focus.
- **UI (jsdom + Testing Library):** axe-core finds no WCAG 2.1 A/AA violations on any of the 11 screens; the roadmap slider announces the new date; Copy puts the headline on the clipboard and confirms it; checklist links go to the right screen; one `h1`, skip link and landmarks; page titles per route; Larger text applies and is saved; **Add to calendar** downloads a valid `.ics`; **Why?** toggles `aria-expanded` and falls back to rule-based text when the AI is offline; ticking a task updates the hours; opportunity tabs follow the ARIA arrow-key pattern; screens needing a plan redirect a new student.
- **Gemini client (fake SDK):** no key → rule-based; `GEMINI_MODEL` used as is; otherwise the newest Flash-Lite model is picked first; 404, 429 and 503 move to the next model and the working one is remembered; a model slower than 3.5 s is skipped, and the request gives up only at the overall 8 s timeout; other errors (bad key) are not retried; a rejected thinking setting is retried once without it; the key is sent only in a header.
- **Calendar:** well-formed CRLF output, open tasks only, future exams and deadlines with a 2-day reminder, stable UIDs, non-https links dropped, escaping that can't inject properties, and 75-octet line folding that never splits a character.
- GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs a dependency audit, typecheck, a Prettier format check, lint, all tests with coverage floors, and the build on every push.

## Run locally

```bash
npm ci
cp .env.example .env      # then paste your own key into .env (never commit it)
npm run dev               # Vite on :5173, API on :8080 (proxied)
```

Production build: `npm run build && npm start` → http://localhost:8080. Without a key the app runs fully, with rule-based text instead of Gemini.

## Deploy (Vercel, live)

The live app runs on Vercel: the built client is served from the CDN and `/api/*` runs [`api/index.js`](api/index.js) as a serverless function.

```bash
vercel link --project careeros-promptwars
vercel env add GEMINI_API_KEY production   # paste the key when prompted; never commit it
vercel deploy --prod
curl https://careeros-promptwars.vercel.app/api/health   # → {"ok":true}
```

Without `GEMINI_API_KEY` the app still works fully, with rule-based text.

## Deploy (Cloud Run, alternative)

```bash
# one-time: store the key in Secret Manager (paste it when prompted, don't echo it)
gcloud secrets create gemini-api-key --replication-policy=automatic
gcloud secrets versions add gemini-api-key --data-file=-

gcloud run deploy careeros --source . --region asia-south1 \
  --allow-unauthenticated --max-instances 2 \
  --set-env-vars GEMINI_MODEL=gemini-3.5-flash-lite \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest

curl https://<your-service>.run.app/api/health   # → {"ok":true}
```

The Cloud Run service account needs the *Secret Manager Secret Accessor* role on the secret.

## Demo walkthrough (`?demo=1`)

1. Open **`/home?demo=1`**. This loads Ananya (2nd-year CSE, 6 h/week, aiming for Frontend Developer) with two weeks of history, and fixes today at **Fri 4 Dec 2026**. Demo data is stored under its own key and never overwrites a real student's data.
2. This week: **NPTEL enrolment (1 h)**, which closes in 6 days; **Learn JavaScript (3 h)**, her biggest ready gap; and **notes-app "Add/edit/delete notes" (3 h)**. Git didn't fit in 7 h. Click **why?** on any task.
3. Click **Simulate next week**. Today jumps 7 days and the check-in opens. Mark NPTEL and JavaScript **Done** and the build **Missed**.
4. See next week: the streak goes **2 → 3**, the missed build carries over (and would be halved if missed again), JavaScript reaching level 2 unlocks **React**, and every change is explained. Tick **Exams next week** to see the plan shrink to one 1 h task with the streak paused, then untick it. Swap a task if you like, then **Accept**. The JavaScript node brightens in the constellation and a new coach note appears.
5. Click **Simulate next week** again: Ananya has an exam on Mon 21 Dec (see **Settings → Exam dates**), so the check-in pre-ticks **Exams next week**. Open **Portfolio** to see her evidence-only summary, and try **Print or save as PDF**.
6. Click **Add to calendar** to download this week, the exam and the NPTEL deadline as an `.ics` file for Google Calendar or your phone.
7. Open **Practice** and take the JavaScript quiz: a pass verifies it and unlocks React and TypeScript in the Skills map. Answer the question of the day, and try "I have some free time" with 30 minutes.
8. Open **Roadmap** to see all of Ananya's steps to internship-ready with a date, and drag the slider to 14 h a week to see it move weeks sooner.
9. Open **Portfolio → Present yourself** for her LinkedIn headline, About and resume bullets (each with Copy), then **Get selected** for her recruiter checklist, internships and STAR interview answers.
10. Open **Change goal** to see the **side-by-side** table of her top 3 roles. Visit **Opportunities** (eligible / stretch, filtered by year and branch, with countdowns) and **Skills** (the text version of the constellation).

## Assumptions

- Opportunity data is **curated and illustrative**, not live; every card says "Sample listing: check dates on the official site".
- Data is stored **per browser** (localStorage). There are no accounts, and it works in incognito.
- Skill levels are **self-reported**.
- A finished learn task raises that skill by **one level**, and a finished (or shrunk) build task completes its milestone. Both are simplifications.
- The **roadmap date is an estimate**: it assumes the planned hours get done, uses the same rules as the weekly plan, and is recomputed after every check-in. "Internship-ready" means every role skill at the needed level, 2 finished projects and applying, not a hiring guarantee.
- Interview answers and resume text are **starting points built from recorded evidence**; students are told to say them in their own words. The 70% skills threshold and 2-project target in the checklist are our judgment of a credible intern profile, not an industry standard.
- The cadence is **weekly**. A week can be checked in early; the next week starts on the check-in day.
- The live app is on **Vercel** rather than Cloud Run (named in the spec): same Express app and headers, simpler to host. The Dockerfile and Cloud Run steps still work.
- The Docker image uses Node 22 LTS, because Node 20 (named in the spec) reached end-of-life in April 2026.

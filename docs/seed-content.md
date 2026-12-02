# CareerOS — Seed Content

Convert each table to the JSON file named in its heading, following the types in `careeros-spec.md` §6.
**Opportunity dates are illustrative.** Every opportunity has `illustrative: true` and the UI labels it as a sample listing. Before the demo, check the links still work and replace any dates you can confirm.

Demo mode fixes `today = 2026-12-04` (event day) so the countdowns look the same every run.

---

## onboarding-quiz.json

Eight "would you rather" questions. Each answer adds +1 to the listed interests. At the end, divide each interest by 3, giving values from 0 to 1.

| # | Option A | A adds | Option B | B adds |
|---|---|---|---|---|
| 1 | Design how a club website looks | visual | Write a script that automates a boring task | systems |
| 2 | Find patterns in IPL match stats | data | Build a robot that follows a line | hardware |
| 3 | Work out how a hacker got into an account | security | Explain a tech idea to your juniors | people |
| 4 | Make an app screen feel smooth and polished | visual | Figure out why a website is slow | systems |
| 5 | Predict which movie a friend will like | data | Connect sensors to a phone app | hardware |
| 6 | Solve a capture-the-flag puzzle | security | Lead a team for a college fest | people |
| 7 | Sketch how an app should work for its users | visual, people | Design how data flows between servers | systems, data |
| 8 | Tinker with a circuit kit | hardware | Poke at an app to find bugs | security |

**Values step:** "Pick the two that matter most to you right now."

| id | label |
|---|---|
| stability | A steady, secure job |
| creativity | Making things that are mine |
| impact | Work that helps people |
| earning | Earning well early |

**Skill self-rating step:** chips 0 None / 1 Basics / 2 Comfortable / 3 Strong for: `html`, `css`, `js`, `python`, `c`, `git`, `sql`, `dsa`. Any other skill starts at 0.

---

## skills.json

| id | name | prereqs | hoursPerLevel | resources (free unless noted) |
|---|---|---|---|---|
| html | HTML | – | 4 | MDN HTML — developer.mozilla.org/en-US/docs/Learn/HTML |
| css | CSS | html | 6 | MDN CSS — developer.mozilla.org/en-US/docs/Learn/CSS; web.dev/learn/css |
| js | JavaScript | html | 10 | javascript.info; MDN JavaScript |
| ts | TypeScript | js | 6 | typescriptlang.org/docs/handbook |
| react | React | js | 10 | react.dev/learn |
| git | Git & GitHub | – | 3 | git-scm.com/book; GitHub Skills — skills.github.com |
| node | Node.js | js | 8 | nodejs.org/en/learn |
| api | REST APIs | js | 5 | MDN HTTP — developer.mozilla.org/en-US/docs/Web/HTTP |
| testing | Testing | js | 5 | vitest.dev/guide |
| sql | SQL | – | 6 | sqlbolt.com |
| python | Python | – | 8 | docs.python.org/3/tutorial; CS50P — cs50.harvard.edu/python |
| c | C programming | – | 8 | CS50x — cs50.harvard.edu/x |
| dsa | Data structures & algorithms | – | 15 | NPTEL DSA courses — nptel.ac.in; CodeChef Learn — codechef.com/learn |
| linux | Linux & terminal | – | 5 | linuxjourney.com |
| networking | Networking basics | – | 8 | NPTEL Computer Networks — nptel.ac.in |
| docker | Docker | linux | 6 | docs.docker.com/get-started |
| cloud | Cloud basics (GCP) | linux | 8 | Google Cloud Skills Boost — cloudskillsboost.google |
| cicd | CI/CD | git, docker | 4 | GitHub Actions docs — docs.github.com/actions |
| stats | Statistics | – | 8 | Khan Academy Statistics — khanacademy.org/math/statistics-probability |
| pandas | pandas | python | 6 | Kaggle Learn Pandas — kaggle.com/learn/pandas |
| dataviz | Data visualisation | pandas | 5 | Kaggle Learn Data Visualization — kaggle.com/learn/data-visualization |
| ml | Machine learning basics | python, stats | 12 | Google ML Crash Course — developers.google.com/machine-learning/crash-course |
| dl | Deep learning | ml | 15 | fast.ai — course.fast.ai |
| genai | Building with LLMs | python, api | 6 | Gemini API docs — ai.google.dev/gemini-api/docs |
| embedded | Microcontrollers (Arduino/ESP32) | c | 10 | Arduino docs — docs.arduino.cc |
| iot | IoT systems | embedded, networking | 8 | NPTEL Introduction to IoT — nptel.ac.in |
| security | Security fundamentals | networking, linux | 8 | TryHackMe (free rooms) — tryhackme.com; OWASP Top 10 — owasp.org/Top10 |
| flutter | Flutter | – | 10 | docs.flutter.dev/get-started |
| figma | Figma | – | 5 | Figma Learn — help.figma.com |
| uxresearch | UX research | – | 5 | Nielsen Norman Group articles — nngroup.com/articles |

---

## roles.json

Interest vector order: **visual, systems, data, hardware, security, people**.
`branchFit`: values not listed default to 0.5.

| id | title | interests | values | branchFit | skills (id:need) |
|---|---|---|---|---|---|
| frontend | Frontend Developer | .9 .3 .1 0 .1 .5 | creativity, earning | CSE .9, CSE-AIML .8, CSE-DS .8, IT .9, ECE .6 | html:3, css:3, js:3, ts:2, react:3, git:2, testing:1, api:1 |
| backend | Backend Developer | .1 .9 .3 .1 .3 .2 | stability, earning | CSE .9, IT .9, CSE-DS .8, CSE-AIML .8, ECE .6 | js:2, node:3, api:3, sql:3, git:2, testing:2, linux:1, docker:1 |
| fullstack | Full-Stack Developer | .6 .7 .2 0 .2 .4 | earning, creativity | CSE .9, IT .9, CSE-AIML .8, CSE-DS .8, ECE .6 | html:2, css:2, js:3, react:2, node:2, api:2, sql:2, git:2 |
| data-analyst | Data Analyst | .3 .2 .9 0 .1 .6 | stability, impact | CSE-DS .9, CSE .8, IT .8, CSE-AIML .8, MECH .6, CIVIL .6 | python:2, sql:3, stats:2, pandas:2, dataviz:2, git:1 |
| ml-engineer | ML Engineer | .1 .5 .9 .1 .1 .2 | earning, impact | CSE-AIML .9, CSE-DS .9, CSE .8, ECE .6 | python:3, stats:2, pandas:2, ml:3, dl:2, git:2, sql:1, dsa:2 |
| genai-dev | GenAI App Developer | .4 .6 .6 0 .2 .5 | creativity, earning | CSE-AIML .9, CSE .9, CSE-DS .8, IT .8 | python:2, api:2, genai:3, js:2, git:2, cloud:1, testing:1 |
| cloud-devops | Cloud & DevOps Engineer | 0 .9 .2 .2 .4 .2 | stability, earning | CSE .8, IT .9, ECE .7, EEE .6 | linux:3, git:2, docker:2, cloud:3, cicd:2, networking:2, python:1 |
| cyber | Cybersecurity Analyst | 0 .5 .2 .2 .9 .2 | stability, impact | CSE .8, IT .9, ECE .7 | networking:3, linux:2, security:3, python:2, git:1 |
| embedded-iot | Embedded & IoT Engineer | .1 .5 .1 .9 .2 .1 | stability, impact | ECE .95, EEE .9, CSE .5, MECH .6 | c:3, embedded:3, iot:2, networking:1, python:1, git:1 |
| mobile | Mobile App Developer | .8 .4 .1 .1 .1 .5 | creativity, earning | CSE .9, IT .9, CSE-AIML .8, CSE-DS .8, ECE .6 | flutter:3, api:2, git:2, figma:1, testing:1 |
| ui-ux | UI/UX Designer | .9 0 .2 0 0 .9 | creativity, impact | CSE .7, IT .7, MECH .6, CIVIL .6 | figma:3, uxresearch:2, html:1, css:1 |

**Role blurbs (one line each, for cards):**
- frontend: Build the parts of apps people see and touch.
- backend: Build the engines behind apps: servers, APIs and data.
- fullstack: Build a whole product, from screen to server.
- data-analyst: Turn messy data into decisions people can act on.
- ml-engineer: Teach computers to learn from data.
- genai-dev: Build useful apps on top of AI models like Gemini.
- cloud-devops: Keep apps running fast and reliably at scale.
- cyber: Find weaknesses before attackers do.
- embedded-iot: Make hardware smart, from sensors to devices.
- mobile: Build apps for the phone in everyone's pocket.
- ui-ux: Design how products work and feel for real people.

---

## projects.json

| id | title | skills | difficulty | milestones (title — hours) |
|---|---|---|---|---|
| notes-app | Personal notes app with search | html, css, js, git | 1 | Layout and styling — 3; Add/edit/delete notes — 3; Search and tags — 3; Save to localStorage and deploy on GitHub Pages — 2 |
| portfolio | Personal portfolio site | html, css, js, git | 1 | Design in Figma or on paper — 2; Build pages — 3; Add projects section — 2; Deploy and add to LinkedIn — 1 |
| react-tracker | Habit tracker in React | react, js, ts, testing | 2 | Components and state — 3; Persist data — 2; Charts — 3; Tests — 2 |
| campus-api | Campus events API | node, api, sql, git | 2 | Design endpoints — 2; CRUD with SQLite — 4; Validation and errors — 2; Deploy — 2 |
| ipl-analysis | IPL stats analysis notebook | python, pandas, dataviz, stats | 1 | Get a dataset from Kaggle — 1; Clean the data — 3; 5 charts with insights — 3; Publish on Kaggle/GitHub — 1 |
| marks-predictor | Exam score predictor | python, ml, pandas | 2 | Collect or find data — 2; Train a baseline model — 3; Evaluate and improve — 3; Simple web demo — 3 |
| study-buddy-bot | Gemini study helper for one subject | python, genai, api | 2 | Prompt design — 2; API call with key in env — 2; Simple UI — 3; Guardrails and tests — 2 |
| deploy-pipeline | Dockerised app with CI/CD | docker, cicd, cloud, git | 2 | Dockerise a small app — 3; GitHub Actions tests — 2; Deploy to Cloud Run — 3 |
| ctf-writeups | Beginner CTF write-ups | security, linux, networking | 1 | Finish 3 TryHackMe rooms — 4; Write up each — 3; Publish on GitHub — 1 |
| smart-plant | Smart plant monitor (ESP32) | c, embedded, iot | 2 | Read soil sensor — 3; Send data over Wi-Fi — 3; Phone dashboard — 3 |
| expense-app | Expense splitter app in Flutter | flutter, api, git | 2 | Screens — 3; Add expenses — 3; Split logic and tests — 3; Build APK — 1 |
| redesign-case | App redesign case study | figma, uxresearch | 1 | Interview 3 students — 2; Find 3 problems — 2; Redesign in Figma — 4; Write case study — 2 |

---

## opportunities.json

`illustrative: true` on all. For `recurring: weekly`, store `weekday` (0 = Sunday) and compute the next occurrence. For `recurring: monthly`, use the last day of the current month. `deadline: null` with no `recurring` means **rolling**: show "Open anytime" and sort it last.

| id | title | org | type | url | deadline / recurring | years | branches | skills |
|---|---|---|---|---|---|---|---|---|
| codechef-starters | CodeChef Starters | CodeChef | contest | codechef.com/contests | weekly, weekday 3 | any | any | dsa |
| leetcode-weekly | LeetCode Weekly Contest | LeetCode | contest | leetcode.com/contest | weekly, weekday 0 | any | any | dsa |
| nptel-jan | NPTEL January semester enrolment | NPTEL | course | nptel.ac.in | 2026-12-10 | any | any | – |
| gdg-event | GDG community tech event, Hyderabad | Google Developer Groups | program | gdg.community.dev | 2026-12-15 | any | any | – |
| unstop-hack | Student hackathon on Unstop | Unstop | hackathon | unstop.com/hackathons | 2026-12-20 | any | any | git |
| h2s-hack | Build-with-AI hackathon | Hack2skill | hackathon | hack2skill.com | 2026-12-28 | any | any | – |
| kaggle-playground | Kaggle Playground Series | Kaggle | contest | kaggle.com/competitions | monthly | any | any | python, pandas |
| skills-boost | Google Cloud Skills Boost monthly challenge | Google Cloud | program | cloudskillsboost.google | monthly | any | any | – |
| sih | Smart India Hackathon (college round) | Govt of India | hackathon | sih.gov.in | 2027-01-20 | any | any | git |
| gssoc | GirlScript Summer of Code | GirlScript | program | gssoc.girlscript.tech | 2027-02-28 | any | any | git |
| gsoc | Google Summer of Code (contributor applications) | Google | program | summerofcode.withgoogle.com | 2027-04-05 | any | any | git |
| aicte-intern | AICTE internship portal | AICTE | internship | internship.aicte-india.org | rolling | 2, 3, 4 | any | – |
| internshala-web | Web development internships | Internshala | internship | internshala.com | rolling | 2, 3, 4 | any | html, css, js |
| internshala-data | Data analysis internships | Internshala | internship | internshala.com | rolling | 3, 4 | any | python, sql |
| mlsa | Microsoft Learn Student Ambassadors | Microsoft | program | mvp.microsoft.com/studentambassadors | rolling | any | any | – |

---

## Demo student (`?demo=1`)

- **Profile:** Ananya, year 2, CSE, 6 hours/week.
  - interests: visual .9, systems .4, data .3, hardware 0, security .1, people .6
  - values: creativity, earning
  - skills: html 2, css 2, js 1, python 1, c 2, git 1, sql 0, dsa 1
- **Target role:** frontend. **Active project:** notes-app, `nextMilestone: 1` (milestone 1 "Layout and styling" was done in week 1).
- **History:**
  - week 1: 3 tasks, 4 of 6 hours done, completion 0.67
  - week 2: 3 tasks, all done, completion 1.0
  - result: streak 2, loadFactor 1.1, 1 freeze banked
- **Today:** 2026-12-04, so NPTEL shows 6 days left (closing soon) and CodeChef Starters shows the next Wednesday.
- **Expected week 3 plan** (golden test), with capacity round(6 × 1.1) = 7 h:
  1. Apply: NPTEL enrolment, 1 h. This is the only one-off deadline within 7 days; LeetCode and CodeChef are recurring, so they can't be urgent.
  2. Learn: JavaScript, 3 h. Of the ready skills (html, css, js, git), it has the biggest gap. TypeScript, React, testing and APIs aren't ready because js is below 2.
  3. Build: notes-app milestone 2 "Add/edit/delete notes", 3 h.
  4. Learn #2 (Git, 3 h) doesn't fit, so it's skipped. 7 h total.

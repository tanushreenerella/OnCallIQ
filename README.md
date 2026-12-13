# OnCallIQ

**Test your incident response before production tests it for you.**

![CI](https://github.com/tanushreenerella/OnCallIQ/actions/workflows/ci.yml/badge.svg)

OnCallIQ is a MERN application for on-call scheduling and incident escalation. It answers three questions every engineering team has:

1. **Who gets paged right now** for this service, given rotations, leave and shift swaps?
2. **What happens if they don't respond?** Who is paged next, and when?
3. **Does our escalation setup actually work?** Replay alerts against a policy, compare two policies, and find coverage gaps *before* a real incident does.

> **Live demo:** https://oncalliq.onrender.com (free hosting: the first load can take about a minute)
>
> **Demo login:** `admin@oncalliq.demo` / `demo1234`

---

## Contents
- [The problem](#the-problem)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Setup and installation](#setup-and-installation)
- [Running the application](#running-the-application)
- [Integrating your backend](#integrating-your-backend)
- [Sandbox API keys](#sandbox-api-keys)
- [API overview](#api-overview)
- [Testing and debugging](#testing-and-debugging)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [AI development experience (Code0)](#ai-development-experience-code0)
- [Further documentation](#further-documentation)

---

## The problem

When a service fails at 2 AM, a team needs the right person paged within minutes. In practice, on-call setups fail in quiet ways: someone is on leave and nobody noticed the gap, the escalation timeout is too long, one engineer absorbs most of the night pages, or the same alert fires ten times and creates ten incidents. Teams usually discover these problems **during** a real incident.

OnCallIQ makes the on-call setup explicit, enforces it during live incidents, lets other systems send alerts in through an API, and lets teams **simulate** incidents to test their rules safely.

### Users and workflows
| User | Main workflows |
|---|---|
| **Admin / manager** | Set up services, rotation and escalation policies · add members · create integration API keys · simulate and compare policies · find coverage gaps · review workload fairness · fire test alerts |
| **Engineer** | See who's on call and their own next shifts · request leave or swaps · acknowledge and resolve incidents they're paged for · add notes · see their own workload |
| **External system** | Send alerts to OnCallIQ with an API key; OnCallIQ decides who gets paged |

---

## Features

**Scheduling**
- Daily or weekly rotations, with **leave** (skip to the next available member) and **swaps** (someone takes a shift)
- "Who's on call" at any moment, including who is **covering for** whom
- **Coverage gap detection**: exact time ranges with nobody on call
- **Gap warning** before saving a leave that would leave the team uncovered
- 14-day schedule timeline per member

**Incidents (live workflow)**
- Alert intake with **duplicate protection**: the same alert sent 10 times concurrently creates exactly 1 incident
- **Skill-based routing**: the on-call member is paged only if they have the service's required skill; otherwise the next qualified member
- **Escalation**: primary → secondary → manager, each with a timeout; the escalation deadline is stored, so it survives a server restart
- Acknowledge / resolve / notes, with a full **event timeline**
- **SLA timer** per severity (critical 5 min, high 15 min, medium 30 min)
- **Runbook** shown on the incident, plus **"Also affected"**: services that depend on the failing one
- In-app notifications (Socket.IO)

**Integrations**
- Admins create and revoke **team API keys** on the Integrations page
- Keys are random, **shown once**, and only their **SHA-256 hash** is stored
- External backends send alerts to `POST /api/integrations/v1/alerts` with an `X-API-Key` header
- The team comes **from the key**, never from the request body
- Alerts reuse the existing intake: same assignment, escalation, event timeline and duplicate protection
- Rate limited

**Sandbox API keys**
- Sandbox keys let developers test an integration safely
- Sandbox incidents are tagged `source: "sandbox"`, shown with a **Sandbox** badge, and go through assignment and escalation as normal
- **Notifications for sandbox incidents are suppressed on the server** (not saved, not sent), so testing never pages anyone

**Simulation and analytics**
- **Simulator**: replay alerts against a policy and see who gets paged, when, and what goes unanswered
- **Game-day presets**: "DB down at 2 AM", "Primary doesn't respond", "Nobody responds", "Alert storm"
- **Compare two policies** on the same alerts, with a plain-English verdict
- **Fairness score**: weighted on-call load (night ×2, weekend ×1.5, critical ×2, escalated-to ×1.5) plus a **suggested shift swap**
- MTTA, SLA breaches, pages per member

**Accounts and security**
- Sign-up creates a new team (multi-tenant); admins add engineers
- Roles: admins configure, engineers respond. Enforced in the UI **and** the API
- Team isolation: another team's data returns 404
- JWT in an httpOnly cookie, bcrypt-hashed passwords
- Validation on every input (Zod), rate-limited login and sign-up, sanitized queries
- Users can change their password (current password required); seeded demo accounts are protected in demo mode so the shared logins keep working
---

## Screenshots

| Overview | Schedule |
|---|---|
| ![Overview](docs/screenshots/admin-03-overview.png) | ![Schedule](docs/screenshots/admin-04-schedule.png) |

| Simulator | Compare policies |
|---|---|
| ![Simulator](docs/screenshots/admin-06-simulator-nobody-responds.png) | ![Compare](docs/screenshots/admin-07-compare-verdict.png) |

| Incidents | Analytics |
|---|---|
| ![Incidents](docs/screenshots/admin-08-incidents-active.png) | ![Analytics](docs/screenshots/admin-10-analytics.png) |

<details>
<summary>More screenshots</summary>

- Login: ![](docs/screenshots/admin-01-login.png)
- Sign-up: ![](docs/screenshots/admin-02-signup.png)
- Coverage gaps: ![](docs/screenshots/admin-05-gaps.png)
- Resolved incident (expanded): ![](docs/screenshots/admin-09-incidents-resolved-expanded.png)
- Setup: ![](docs/screenshots/admin-11-setup.png)
- Members: ![](docs/screenshots/admin-12-members.png)
- Validation error: ![](docs/screenshots/admin-13-schedule-leave-validation-error.png)
- Gap warning: ![](docs/screenshots/admin-14-schedule-gap-warning.png)
- Engineer overview (my next shifts): ![](docs/screenshots/engineer-01-overview.png)
- Engineer workload: ![](docs/screenshots/engineer-02-analytics.png)
<!-- After taking them, add:
- Integrations page: ![](docs/screenshots/admin-15-integrations.png)
- Sandbox incident: ![](docs/screenshots/admin-16-sandbox-incident.png)
-->
</details>

---

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Axios, Recharts, Lucide icons, plain CSS (design tokens) |
| Backend | Node.js, Express 5, Mongoose, Zod, JWT (httpOnly cookies), bcrypt, Helmet, CORS, express-rate-limit, express-mongo-sanitize, Socket.IO |
| Database | MongoDB (Atlas) |
| Testing | Jest, Supertest, mongodb-memory-server, fast-check (property-based) |
| CI / hosting | GitHub Actions (server tests, idempotency check, client build) · Render (single service) |

---

## Architecture

```
oncalliq/
├── client/                    React app (Vite)
│   └── src/
│       ├── pages/             Overview, Schedule, Gaps, Simulator, Compare, Incidents,
│       │                      Analytics, Setup, Members, Integrations, Login, Signup
│       ├── components/        Shared UI (cards, stepper, timeline, alerts, toasts)
│       ├── api/               Axios client, one function per endpoint
│       └── context/           Auth state
├── server/
│   ├── src/
│   │   ├── engine/            PURE business logic (no Express, no Mongoose)
│   │   │   ├── resolver.js        who is on call at time T
│   │   │   ├── routing.js         skill-based responder selection
│   │   │   ├── escalation.js      escalation timeline for one alert
│   │   │   ├── advanceIncident.js live incident state transitions
│   │   │   ├── coverage.js        coverage gap detection
│   │   │   ├── simulate.js        alert replay + policy comparison
│   │   │   ├── fairness.js        weighted load + swap suggestion
│   │   │   ├── sla.js             acknowledgement SLA
│   │   │   └── impact.js          dependent services (cycle-safe)
│   │   ├── models/            Mongoose schemas + indexes
│   │   ├── controllers/       HTTP request → load data → call engine → respond
│   │   ├── routes/            Express routers
│   │   ├── validators/        Zod schemas
│   │   ├── middleware/        auth, roles, team ownership, API keys, validation, rate limits
│   │   ├── services/          incident advancement, notifications, accounts
│   │   └── utils/             engine adapters (ObjectId → string), team scoping, pagination
│   ├── tests/                 unit, property-based, API, workflow and integration tests
│   └── scripts/               verify-idempotency.js
├── docs/                      PRD, decision records, integration guide, screenshots, Code0 evidence
└── .github/workflows/ci.yml
```

**Request flow:** route → Zod validation → auth / role / team checks (or API-key check for integrations) → controller loads documents → `engineAdapters` convert them to plain objects with string IDs → pure engine function → response.

**Why a pure engine?** All scheduling and escalation rules live in plain functions with no database or HTTP code. They are fast to test, deterministic (time is always passed in, never read from the clock), and the **simulator and the integration API use exactly the same code** as in-app incidents, so behaviour is consistent everywhere. See [docs/adr](docs/adr).

**Data model:** Team, User, Member, Service (`dependsOn`, `requiredSkill`, `runbook`), Rotation (one per team), Override (`leave` | `swap`), EscalationPolicy (versioned levels), Incident (status, level, `escalateAt`, events, source), Notification, ApiKey (hash only).

---

## Setup and installation

**Requirements:** Node.js 20+, npm, and a MongoDB connection string (MongoDB Atlas free tier works).

```bash
git clone https://github.com/tanushreenerella/OnCallIQ.git
cd OnCallIQ

cd server && npm install
cd ../client && npm install
```

**Environment variables**

`server/.env` (copy from `server/.env.example`):
```
PORT=5000
MONGO_URI=<your MongoDB connection string>
JWT_SECRET=<a long random string>
CLIENT_ORIGIN=http://localhost:5173
DEMO_MODE=true
```

`client/.env` (copy from `client/.env.example`):
```
VITE_DEMO_MODE=true
```

`DEMO_MODE` enables the one-click demo accounts on the login page. Never commit `.env` files.

---

## Running the application

```bash
# 1. Load demo data (replaces only the demo "Platform" team; other teams are untouched)
cd server
npm run seed

# 2. Start the API (http://localhost:5000)
npm run dev

# 3. In a second terminal, start the frontend (http://localhost:5173)
cd client
npm run dev
```

**Demo accounts** (password `demo1234`):
| Role | Email |
|---|---|
| Admin | admin@oncalliq.demo |
| Engineers | alice@ / bob@ / carol@ / dave@oncalliq.demo |

The seed creates a team with 4 members, a weekly rotation, a current leave and a future swap, 3 services with dependencies and runbooks, 2 escalation policies, and 20 past incidents, so every page has data.

**Try this:** log in as Admin → Simulator → click "Nobody responds" → Compare v1 vs v2 → Incidents → "Fire test alert" → log in as the paged engineer in a private window → Acknowledge → Resolve.

---

## Integrating your backend

Any backend or monitoring tool can send alerts to OnCallIQ.

**1. Create a key.** Log in as admin → **Integrations** → create a key and copy it. It is shown only once.

**2. Send an alert:**
```bash
curl -X POST http://localhost:5000/api/integrations/v1/alerts \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <your key>" \
  -d '{
    "service": "Database",
    "severity": "high",
    "title": "Connection pool exhausted",
    "idempotencyKey": "db-alert-001"
  }'
```
On the live demo, replace `http://localhost:5000` with the live URL.

**3. Response.** The response contains `incidentId`, `status`, `assignedTo` and `duplicate`. Sending the same `idempotencyKey` again returns the same incident with `duplicate: true`.

| Status | Meaning |
|---|---|
| 400 | Invalid request body |
| 401 | Missing or invalid API key |
| 404 | Service doesn't belong to the key's team |
| 429 | Rate limit exceeded |

Full guide with a Node.js example: [docs/INTEGRATION.md](docs/INTEGRATION.md).

---

## Sandbox API keys

Sandbox keys are for testing an integration without disturbing anyone.

- Sandbox keys can only be created on the demo team.
- The team always comes from the key, so a caller can't send alerts to another team.
- Sandbox alerts create incidents tagged `source: "sandbox"`, shown with a **Sandbox** badge.
- They go through assignment, escalation and the event timeline exactly like normal incidents.
- **Notifications are suppressed on the server**: nothing is saved or sent over Socket.IO, so no one is paged.
- Production keys keep normal notification behaviour.

Sandbox isolation is by team, not a separate database (see [Known limitations](#known-limitations)).

---

## API overview

All routes are under `/api`. Everything except health, login and sign-up requires authentication. The integration endpoint uses an API key instead. Writes to configuration require the admin role.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/signup`, `/auth/login`, `/auth/logout` · GET `/auth/me` | Accounts |
| GET/POST/PATCH/DELETE | `/teams`, `/members`, `/services`, `/rotations`, `/overrides`, `/policies` | CRUD (team-scoped) |
| GET | `/teams/:id/oncall?at=` | Who is on call at a time |
| GET | `/teams/:id/gaps?from=&to=` | Coverage gaps (max 90 days) |
| POST | `/teams/:id/simulate` | Replay alerts against a policy (admin) |
| POST | `/teams/:id/compare` | Compare two policies (admin) |
| POST | `/teams/:id/alerts` | Fire an alert from the app (idempotent by `idempotencyKey`) |
| GET | `/incidents`, `/incidents/mine`, `/incidents/:id` | Incidents (engineers see only theirs) |
| POST | `/incidents/:id/ack`, `/resolve`, `/notes` | Incident actions |
| GET | `/services/:id/impact` | Services that depend on this one |
| GET | `/teams/:id/analytics`, `/analytics/mine`, `/shifts/mine` | Analytics and personal views |
| GET/POST/DELETE | `/integrations/keys` | List, create and revoke API keys (admin) |
| POST | `/integrations/v1/alerts` | Send an alert from an external system (`X-API-Key`) |
| PATCH | `/auth/password` | Change your password (current + new) |

**Error format:** every error returns `{ "error": "<message>" }` with a meaningful status: 400 validation, 401 not logged in or bad key, 403 wrong role, 404 not found or another team's data, 409 duplicate or conflicting update, 429 rate limited.

---

## Testing and debugging

### Running the tests
```bash
cd server
npm test -- --runInBand          # all tests
npm run verify:idempotency       # 10 concurrent identical alerts → exactly 1 incident
```
Use `--runInBand`: each API suite starts its own in-memory MongoDB, and running them in parallel needs several GB of free disk. CI runs the server tests, the idempotency check and the client build on every push.

**Latest result:** 17 test suites, **132 tests passing**. Full output: [docs/test-output.txt](docs/test-output.txt).

### What is tested
| Level | Coverage | Tools |
|---|---|---|
| Unit (engine) | Exact handover boundaries, overlapping overrides, everyone on leave, wrap-around, invalid input, escalation timing (ack exactly at the timeout counts as late), skipped levels, skill routing, gap merging, dependency cycles, SLA, fairness weights | Jest, **80% engine coverage enforced** |
| Property-based | The resolver only ever returns a rotation member or an active swap (1,000 random schedules); the simulator is deterministic and never mutates its input (500 random inputs) | fast-check |
| API + database | Validation (400), auth (401), roles (403), **Team A cannot read Team B's data (404)**, duplicate rotation (409), on-call, simulate, incident lifecycle | Supertest + in-memory MongoDB |
| Workflows | End-to-end journeys through the API: setup → on-call → leave → alert → duplicate alert → escalation → ack → resolve | Supertest |
| Integration API | Bad key 401, invalid body 400, another team's service 404, duplicate `idempotencyKey` returns the same incident, keys stored only as hashes | Supertest + in-memory MongoDB |
| Sandbox | Sandbox incidents create no notifications; production incidents still notify | Supertest |
| Concurrency | 10 simultaneous identical alerts, 5 bursts. **With the unique index removed, the check fails 10/10**, which proves it tests the right thing. | Node script |

### Manual workflow checklist (verified in the browser)
- [x] Sign up → new empty team; log out → protected pages redirect to login
- [x] Overview shows who is on call and "covering for" when someone is on leave
- [x] Leave with end before start → validation error; leave that creates a gap → warning
- [x] Game-day preset → escalation timeline; Compare → verdict
- [x] Fire alert → assigned → ack → resolve, with notifications and timeline
- [x] Engineer cannot open admin pages and gets 403 from admin APIs
- [x] Create an API key → curl an alert → incident appears; wrong key → 401; same `idempotencyKey` → same incident
- [x] Sandbox alert → Sandbox badge, no notification

### Bugs found and fixed
| Bug | Cause | Fix |
|---|---|---|
| Every API route returned 500, including `/api/health` | `express-mongo-sanitize` assigns to `req.query`, which is read-only in Express 5 | Make `req.query` writable before the sanitizer runs |
| API tests could not connect to the test database | Default in-memory MongoDB 8.x binary failed the handshake with the driver Mongoose pins | Pinned the test server to MongoDB 7.0.14 and fixed the Jest setup |
| Tests failed randomly with startup errors | Disk full; parallel suites each start a MongoDB | Freed space; run with `--runInBand` |
| The seed script would have deleted other teams' real data on the shared Atlas cluster | It cleared every collection | Seed now replaces only the demo team |
| Updating a service without `dependsOn` wiped its dependencies | Partial updates overwrote list fields | Lists are kept unless sent |
| Incident list showed the oldest incidents first and skipped overdue escalations | Missing sort; escalation not applied on load | Newest first; overdue escalations applied when loading |
| Escalation used the raw, unvalidated `firedAt` | Input passed through before validation | Uses the validated date |
| The idempotency check could pass by luck | Requests didn't truly overlap | Open connections first; repeat 5 bursts of 10 |
| CI would fail on Linux | Lockfile listed only the Windows build of a Jest dependency | Added the other platform entries |

---

## Deployment

OnCallIQ runs as **one web service**: in production, Express serves the built React app and the API from the same origin, so login cookies work without cross-site settings.

- **Host:** Render (web service), connected to this GitHub repository
- **Database:** a **separate MongoDB Atlas demo database**, so the public demo never touches other data
- **Build:** installs and builds the client, then installs the server
- **Start:** runs the Express server, which serves `client/dist` and falls back to `index.html` for non-API routes
- **Production settings:** `trust proxy` enabled, secure cookies, `PORT` from the host
- **Environment variables:** `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `NODE_ENV=production`, `DEMO_MODE=true`, `VITE_DEMO_MODE=true` (build time)
- The demo data is seeded once; the server never seeds on start.

Step-by-step instructions: [DEPLOY.md](DEPLOY.md).

**Live demo:** https://oncalliq.onrender.com. The free plan sleeps after inactivity, so the first load can take about a minute.

---

## Known limitations
- One rotation per team (layered or follow-the-sun rotations are future work)
- All scheduling is in UTC; members' timezones are stored but not used for display
- Fairness scores cover all time (no "last 30 days" filter yet), and the swap suggestion does not check skills
- Notifications are in-app only (no email, SMS or phone)
- No outgoing webhooks: status changes are visible in the app, not pushed back to the system that sent the alert
- API keys have no scopes or expiry; they can be revoked
- Sandbox isolation is by team inside the demo team, not a separate database
- No browser end-to-end tests yet; workflows are tested through the API
- The JavaScript bundle is larger than ideal (no code-splitting yet)
- The free hosting plan sleeps when idle

**Future work:** layered rotations, timezone-aware display, email/Slack notifications, outgoing webhooks, scoped and expiring API keys, Playwright E2E tests, Docker setup.

---

## AI development experience (Code0)

I used the **Code0 (CodeZero) VS Code extension** as my main development assistant for the core of the project. My workflow: I wrote a short, specific prompt; Code0 read the codebase, often proposed a plan or asked me questions where the spec was ambiguous; I made the decisions, reviewed every change, and verified it myself (running tests, hand-checking edge cases, testing in the browser) before committing. Approved Code0 plans are in [docs/code0](docs/code0).

### 1. Building the on-call resolver with boundary tests
- **Task:** a pure function `whoIsOnCall({rotation, overrides}, atTime)` with daily/weekly rotations, half-open override intervals and a deterministic tie-break, plus Jest tests.
- **How Code0 helped:** wrote the function and, through its test-writer agent, drafted 15 tests covering exact handover boundaries, override edges, overlapping overrides, everyone on leave and invalid input.
- **What I verified:** hand-checked a weekly rotation with 3 members (weeks 0, 1, 2, 3 → members 0, 1, 2, 0); changed `<` to `<=` in the boundary check to confirm a test fails; confirmed no Express or Mongoose imports.
- **Outcome:** 15/15 tests passing; the resolver is the foundation every other feature uses.

### 2. Escalation engine with explicit design decisions
- **Task:** simulate primary → secondary → manager escalation from timestamps only.
- **How Code0 helped:** it noticed the models folder was empty (an earlier step hadn't completed) and **asked me** how to proceed instead of guessing; I chose to create all six models. It also stated two decisions the spec left open: leave is checked at the alert time, and a skipped level still uses up its timeout.
- **What I verified:** worked through the manager-timing math by hand (paged at 0, 15, 35 minutes); checked that an ack exactly at the timeout counts as late.
- **Outcome:** 25 tests passing; both decisions documented in [docs/adr](docs/adr).

### 3. Refactoring and new engine modules (routing, coverage)
- **Task:** skill-based routing and coverage gap detection, reusing existing logic.
- **How Code0 helped:** exported `isOnLeave` from the resolver and removed a duplicate copy in the escalation engine, and in doing so **found a latent bug** (an unvalidated date passed through). It built gap detection from breakpoints (handovers and override edges) instead of sampling every minute.
- **What I verified:** checked the tricky cases (on-call member also on leave, a swap partly filling a gap, gaps before the rotation starts) and ran the full suite.
- **Outcome:** 38 tests passing; one shared leave check across the engine.

### 4. REST API design and database integration
- **Task:** CRUD for all resources plus the on-call, gaps, simulate and compare endpoints, with validation.
- **How Code0 helped:** produced a written plan with a **Decisions** section ([docs/code0/api-plan.md](docs/code0/api-plan.md)): one rotation per team, an explicit `policyId` for simulations, and an adapter layer converting ObjectIds to strings (the engine compares IDs with `===`, which silently fails between two ObjectId objects).
- **What I verified:** on review I asked for a **unique index** on `Rotation.teamId` so two simultaneous requests can't both create a rotation, mapped to 409. I then seeded real data and called `GET /api/teams/:id/oncall`: it correctly returned the member covering for someone on leave.
- **Outcome:** a working API on MongoDB Atlas; the decisions are recorded as ADRs.

### 5. Debugging the test database setup
- **Task:** get the API tests running against an in-memory MongoDB.
- **How Code0 helped:** when the disk filled up mid-task (ENOSPC), it **stopped and reported it** instead of working around it, and it traced a connection failure to a version mismatch between the default MongoDB 8.x test binary and the driver version Mongoose uses. The final fix to the Jest setup was completed with another assistant.
- **What I verified:** freed disk space, re-ran the suite, and kept CI on Ubuntu 22.04 because MongoDB 7.0.14 has no build for 24.04.
- **Outcome:** a reproducible test database for local runs and CI ([docs/code0/debugging.md](docs/code0/debugging.md)).

**Built with Code0:** the scheduling engine and its tests, the REST API, the first React pages, game-day presets, the policy-comparison verdict, the gap warning, and the early incident workflow.

**Built with other assistants:** after the Code0 monthly usage limit ran out, I used Codex and Claude Code for the later work: accounts and roles, team isolation, notifications, analytics, the setup and members pages, security hardening, workflow tests, screenshot tooling, the integration API, sandbox keys and the deployment setup. I followed the same process: short prompts, reading every diff, and checking with tests and the browser.

**What I learned:** AI is most useful when the prompt is narrow and the code has tests to check it against. The most valuable moments were when the assistant asked a question or flagged a problem (empty models folder, full disk, a destructive seed) rather than silently guessing.

---

## Further documentation
- [Product requirements](docs/PRD.md)
- [Architecture decision records](docs/adr)
- [Integration guide](docs/INTEGRATION.md)
- [Deployment guide](DEPLOY.md)
- [Code0 plans and debugging notes](docs/code0)
- [Test output](docs/test-output.txt)

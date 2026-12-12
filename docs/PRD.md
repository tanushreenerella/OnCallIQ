# OnCallIQ – Product Requirements

## 1. Problem
Engineering teams run an on-call rotation so someone is always responsible when a service breaks. On-call setups fail quietly:
- A member goes on leave and nobody notices the schedule now has a gap.
- An escalation timeout is too long, so incidents sit unacknowledged.
- The same alert fires many times (retries, flapping) and creates duplicate incidents.
- One engineer absorbs most night and weekend pages.

These problems are usually discovered **during** a real incident. OnCallIQ makes the setup explicit, enforces it during live incidents, and lets teams test it beforehand.

## 2. Users
| User | Goal |
|---|---|
| **Admin / engineering manager** | Configure the team, keep coverage complete, choose a good escalation policy, balance workload |
| **On-call engineer** | Know when they're on call, request leave, respond to incidents quickly |

## 3. Core workflows
1. **Set up a team:** sign up (creates a team) → add members with skills → add services (required skill, dependencies, runbook) → create a rotation → create an escalation policy.
2. **Who's on call:** anyone opens Overview and sees the current on-call member, whether it comes from the rotation or an override, and who they're covering for.
3. **Request leave:** an engineer adds leave; the app warns if this leaves a coverage gap; invalid ranges are rejected.
4. **Live incident:** an alert arrives → duplicates are merged → the on-call member with the right skill is paged → if they don't acknowledge in time, the next level is paged → someone acknowledges and resolves → everything is recorded on a timeline.
5. **Test a policy:** an admin replays alerts (or a game-day preset) against a policy, compares two policies, and reads a plain-English verdict.
6. **Review workload:** an admin sees pages and weighted load per member and a suggested shift swap; engineers see their own workload.

## 4. Functional requirements
- Rotations: daily or weekly, ordered members, UTC start time; one rotation per team.
- Overrides: `leave` (member unavailable) and `swap` (member takes the shift), half-open `[from, to)`.
- Escalation policies: ordered levels (primary, secondary, manager) with timeouts ≥ 1 minute; edits create a new version.
- Alert intake is idempotent per team and idempotency key.
- Routing respects the service's required skill and leave.
- Incidents: triggered → acknowledged → resolved, with notes and an event timeline; only paged members (or admins, for resolve) can act.
- SLA for acknowledgement by severity.
- Coverage gaps for any range up to 90 days.
- Simulation and comparison use the same rules as live incidents.
- Fairness: weighted load (night, weekend, critical, escalated) and a swap suggestion.

## 5. Non-functional requirements
- **Security:** authentication on every non-public route; role checks in UI and API; strict team isolation (other teams' data returns 404); validated input; rate-limited login and sign-up.
- **Reliability:** duplicate-safe alert intake under concurrency; escalation deadlines stored in the database, not in memory; conditional updates so an incident can't be acknowledged or escalated twice.
- **Correctness:** deterministic engine (time passed in, never read from the clock); tested boundaries.
- **Usability:** clear error messages, loading and empty states, works on narrow screens.

## 6. Out of scope (this version)
Email/SMS/phone notifications, layered or follow-the-sun rotations, timezone-aware display, integrations with monitoring tools, an AI assistant.

## 7. Success measures
- Zero duplicate incidents for repeated alerts.
- Every coverage gap visible before it happens.
- An admin can compare two policies and pick one in under a minute.

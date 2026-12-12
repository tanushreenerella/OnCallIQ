Source: C:\Users\tanus\.code0\plans\oncalliq-client-simulator.md; copied Decisions and Approach sections verbatim where present.

## Approach

All paths below are under `client/src/`.

**Shared pieces reused by Simulator and Compare**
- `hooks/useAlertForm.js`: a small hook holding the state both pages need identically — `alerts` (rows of `{ id, serviceId, firedAt }`, `firedAt` as a `datetime-local` string), `responseDelays` (`{ [memberId]: { noResponse: bool, minutes: number } }`) — plus `buildAlertsPayload()` (maps rows to `{ id, serviceId, firedAt: <ISO> }`) and `buildResponseDelaysPayload()` (an object with only the members whose `noResponse` is false, so an unset/"no response" member is simply absent from `responseDelaysMin` — matching `escalation.js`'s `delays[targetMemberId]` lookup, where an absent key means that member never acks).
- `components/AlertBuilder.jsx`: one row per alert — a service `<select>` (team's services, by name) and a `datetime-local` "fired at" input — plus "Add alert" / per-row remove buttons. Takes `services`, `alerts`, `onChange`.
- `components/ResponseDelays.jsx`: one row per team member — name, a "No response" checkbox, and a minutes `<input type="number">` that's disabled when checked. Takes `members`, `delays`, `onChange`.
- `components/StatusBadge.jsx`: pill for an escalation's `status` (`acknowledged` / `unacknowledged` / `no_coverage`), styled like the existing `SourceBadge` (new `.badge-acknowledged` / `.badge-unacknowledged` / `.badge-no_coverage` classes in `styles/shared.css`).
- `components/SummaryCards.jsx`: the 5 summary numbers as cards — total, acked, unacked, no coverage, MTTA (`mttaMin`, rounded, or "—" when `null`, which `simulate.js` returns when nothing acked).
- `components/AlertTimeline.jsx`: one card per `results[]` entry — resolves `alertId` back to the submitted alert (for the service name and fired-at time, since the server's result only carries `alertId`, not the original `serviceId`/`firedAt`), a `StatusBadge` for `escalation.status`, and the `escalation.pages` list (`role`, member name via `membersById`, `pagedAt`).
- `utils/format.js`: `toDatetimeLocalValue(date)` (local-time `YYYY-MM-DDTHH:mm` for pre-filling `datetime-local` inputs — `Date#toISOString` is UTC and the wrong shape) and `formatDuration(ms)` (`"1d 3h"`, `"45m"`, etc., dropping zero components).

**Simulator page (`pages/Simulator.jsx`)**
- Fetches the team's services, members, and policies on mount (same list-then-filter-by-team pattern as `Overview`/`Schedule`).
- `useAlertForm` for the alert rows + delays, plus its own `policyId` select (labelled `v{version}`, since `EscalationPolicy` has no name field).
- "Run simulation" calls `teams.simulate(team._id, { alerts: buildAlertsPayload(), policyId, responseDelaysMin: buildResponseDelaysPayload() })`; disabled while no alerts are defined or no policy is chosen. Server errors (e.g. a row with no service) render in the page's `Alert`.
- Renders `SummaryCards` + `AlertTimeline` for the result once the call succeeds.

**Compare page (`pages/Compare.jsx`)**
- Same fetch + `useAlertForm` as Simulator, but two policy selects (A/B).
- "Compare" calls `teams.compare(team._id, { alerts: buildAlertsPayload(), policyAId, policyBId, responseDelaysMin: buildResponseDelaysPayload() })`.
- Renders two `SummaryCards` side by side (CSS grid, one column per policy, each labelled with its version) from the `{ a, b }` response. No `AlertTimeline` here — `compare` only returns summaries, not per-alert results.

**Gaps page (`pages/Gaps.jsx`)**
- `from`/`to` `datetime-local` inputs, defaulting to now / now+7 days via `toDatetimeLocalValue`.
- Calls `teams.getGaps(team._id, from, to)` on mount with the defaults, and again on "Find gaps". Server errors (e.g. range > 90 days) render in `Alert`.
- Renders either an `EmptyState` saying "Fully covered" when `gaps.length === 0`, or a list of cards — each gap's `from`–`to` formatted plus its duration via `formatDuration`. Gaps carry no member/service ids (they're pure time ranges), so there's nothing to map to a name here.

**Wiring**
- `components/Layout.jsx`: add `NavLink`s for `/simulator`, `/compare`, `/gaps`.
- `App.jsx`: add the three routes under the existing `Layout` element.

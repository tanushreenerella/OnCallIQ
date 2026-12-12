Source: C:\Users\tanus\.code0\plans\oncalliq-client-presets-verdict-gapwarn.md; copied Decisions and Approach sections verbatim where present.

## Decisions

- **Compare verdict and "manager page" wording.** The example sentence ("...1 fewer manager page") implies a per-role page breakdown, but `POST /compare` only returns `{ a: summary, b: summary }` — each summary has `pagesPerMember` (counts per member, not per role), with no per-alert `results` at all (that's `simulate`-only). Asked the user whether to call `simulate` twice instead (to get real role breakdowns) or drop the role-specific wording; they chose to drop it. The verdict sentence is built only from what `/compare`'s summary actually contains: acked/MTTA/total-pages deltas, not a role breakdown. One `/compare` call, no server change.

## Approach

All paths below are under `client/src/`.

**1. Simulator game-day presets**
- `presets.js`: an array of `{ label, build({ services, members, policies }) }`. Each `build` resolves the scenario's service/member names against the *currently loaded* lists (not hardcoded ObjectIds, since those change every reseed) via small `findServiceId(services, name)` / `findMemberId(members, name)` lookups, and returns `{ alerts, responseDelays, policyId }` in the same shape `AlertBuilder`/`ResponseDelays`/the policy `<select>` already use.
  - **"DB down at 2 AM"**: one alert against `Database`, fired at today 02:00 (local). All four seeded members (`Alice`, `Bob`, `Carol`, `Dave`) get an 8-minute delay (groggy but responsive) — enough to ack under the slower policy (`v2`, 15-min primary timeout) but not the faster one (`v1`, 5-min), which is the point of a 2 AM page. Policy: `v1`.
  - **"Primary doesn't respond"**: one alert against `Database`, fired now. `Alice`/`Bob` set to "no response", `Carol`/`Dave` to a 5-minute delay — whichever of the four ends up primary by the live rotation, the scenario still demonstrates an escalation handing off to someone who does respond. Policy: `v1`.
  - **"Nobody responds"**: one alert against `Database`, fired now, all four members set to "no response" — guaranteed `unacknowledged` or `no_coverage`. Policy: `v1`.
  - **"Alert storm: 5 alerts in 10 min"**: 5 alerts, 2 minutes apart, cycling `Database`/`Payments`/`Auth`/`Database`/`Payments`, all members at a 5-minute delay. Policy: `v2` (longer timeouts, so overlapping pages are visible rather than everything acking instantly).
- `hooks/useAlertForm.js`: extract its two payload-building functions (`toAlertsPayload(alerts)`, `toResponseDelaysPayload(responseDelays)`) as standalone exports the hook's own `buildAlertsPayload`/`buildResponseDelaysPayload` now just call with the current state. This lets `Simulator.jsx` build a request straight from a preset's freshly-built data, instead of from the hook's state — which wouldn't have re-rendered yet in the same event handler (React state updates aren't synchronous), so reading it immediately after `setAlerts(...)` would run the *previous* alerts.
- `pages/Simulator.jsx`: 4 buttons above the alert builder. Each one builds the preset's data, calls `setAlerts`/`setResponseDelays`/`setPolicyId` (so the form visibly reflects what's about to run), and runs the simulation immediately using that same freshly-built data (via the extracted pure functions above) rather than through the regular "Run simulation" button's state-reading path.

**2. Compare verdict**
- `utils/verdict.js`: `buildVerdict(a, b, labelA, labelB)` — compares summary `b` against `a` and returns one sentence. Three possible clauses, each included only when non-zero: acked delta ("N more/fewer acknowledged"), MTTA delta in minutes ("MTTA N min slower/faster" — omitted if either `mttaMin` is `null`, since there's nothing to compare), and total-pages delta (sum of `pagesPerMember` values, "N more/fewer total pages"). If every clause is zero, returns "`{labelB}` performs the same as `{labelA}`." Otherwise `"{labelB}: {clauses joined by commas}."` — matching the example's cadence and tense, minus the per-role clause (see Decisions).
- `pages/Compare.jsx`: after a successful compare, renders `buildVerdict(result.a, result.b, policyVersion(policyAId), policyVersion(policyBId))` as a sentence above the two side-by-side `SummaryCards`.

**3. OverrideForm gap warning**
- `components/GapWarning.jsx`: a yellow box taking `gaps` and `onConfirm` — lists each gap's `from`–`to` (reusing the formatting already used on the Gaps page) and a "Save anyway" button.
- `styles/shared.css`: a `.warning` box style (yellow, next to the existing red `.alert`).
- `components/OverrideForm.jsx`: on submit, if `kind === 'leave'` and there's no already-confirmed warning pending, call `teams.getGaps(teamId, from, to)` first. If it returns any gaps, store them and render `GapWarning` instead of submitting; its "Save anyway" button calls the actual `overridesApi.create(...)` (the existing submit logic, extracted into its own function so both paths call it). If there are no gaps — or `kind === 'swap'`, which only ever adds coverage and is never checked — submission proceeds exactly as it does today. Editing any field after a warning is shown clears it, so a changed range is re-checked on the next submit.

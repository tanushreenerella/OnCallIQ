Source: C:\Users\tanus\.code0\plans\oncalliq-client-saas-polish.md; copied Decisions and Approach sections verbatim where present.

## Approach

All paths below are under `client/src/`.

**Design tokens (`index.css`, `components/Layout.css`, `styles/shared.css`)**
- `index.css`: load Inter (`<link>` in `index.html`, falling back to the existing system-sans stack), set `--sans: 'Inter', system-ui, ...`. Add an 8px spacing scale (`--space-1: 4px` through `--space-5: 32px`) and a dark-sidebar token set (`--sidebar-bg`, `--sidebar-text`, `--sidebar-text-muted`, `--sidebar-active-bg`) alongside the existing light-content tokens (`--bg`, `--surface`, `--text`, etc.), plus status tokens (`--status-good`/`--status-warning`/`--status-critical`, each with a light "-bg" wash for row/badge backgrounds) and a single `--accent` (kept as the existing purple `#5b4bda` — "one accent color" against both the dark sidebar and light content). The 8px scale and these new tokens are applied to every component touched by this plan and to card/page-level spacing; it isn't a line-by-line retrofit of every pre-existing padding value in untouched components — that's out of scope for this pass.
- `styles/shared.css`: `.card` gets a softer shadow (`0 1px 2px rgba(0,0,0,.04), 0 8px 20px rgba(0,0,0,.06)`) and a slightly larger radius (12px).
- `components/Layout.css`: sidebar switches from `var(--surface)`/light to the new dark-sidebar tokens; nav active/hover states re-themed for a dark background.

**Shared primitives (new)**
- `components/Avatar.jsx`: a filled circle with the first letter of a name, sized via a `size` prop — used by the Overview hero card.
- `components/StatCard.jsx`: `{ label, value }` — the small stat tiles for Overview.
- `components/Stepper.jsx`: a generic vertical stepper — takes `steps: [{ label, time, color }]` and renders a connecting line with a colored dot per step. Shared by the Simulator timeline and the Incidents event history, each supplying its own color mapping (see those sections) — the component itself knows nothing about escalation or incident status.
- `components/Toast.jsx` + `components/ToastProvider.jsx` + `hooks/useToast.js`: a small React Context provider (mounted once in `App.jsx`) exposing `showToast(message)`; renders a fixed-position stack, each toast auto-dismissing after ~3s. Wired into: `OverrideForm`'s create (and its "Save anyway" path) and `OverridesTable`'s delete on the Schedule page, and `Incidents.jsx`'s ack/resolve/fire-test-alert successes. Every one of those actions already tracks its own in-flight state (`submitting`/`checking`/`actingOn`/`firing`); this pass makes sure each of those states actually disables its button (auditing the existing code, not introducing new loading state where it's already there).
- `styles/shared.css`: severity badge classes (`badge-severity-low/medium/high/critical`) and the status-row wash classes used by Incidents.

**Overview (`pages/Overview.jsx`, `components/OnCallNow.jsx`)**
- `OnCallNow.jsx` becomes the hero: larger card, `Avatar` for the on-call member, name at a bigger size, the existing `SourceBadge` and "covering for" line kept as-is.
- `Overview.jsx` adds a stat-card row above the hero: **Members** (the team's member count, already fetched), **Open gaps next 7 days** (`teams.getGaps(team._id, now, now+7d).gaps.length` — the same rolling window the page's own "next 7 days" strip already uses), **Overrides this week** (count of the team's overrides whose `[from, to)` window intersects that same rolling `now`–`+7d` window — "this week" is defined as that window for consistency with the rest of the page, not a calendar week, since nothing else in the app has a calendar-week concept). Both new counts need the team's overrides, which Overview doesn't currently fetch — added alongside its existing members fetch.

**Schedule (`pages/Schedule.jsx`, new `components/MemberTimeline.jsx`, `components/CoverageBand.jsx`)**
- A gap is a property of the team (no one is on call), not of any one member, so it gets its own band above the member rows rather than being drawn inside a specific member's bar.
- Day-granularity (14 cells, not sub-day), matching the existing `WeekStrip`'s own 7-day/one-sample-per-day precedent: `Schedule.jsx` fires 14 `teams.getOncall(team._id, <noon UTC that day>)` calls in parallel for today + 13 more days. Each day's result names at most one on-call member (or `null`), so a day is a team-wide gap (if `null`) or that one member's on-call day — never more than one member's cell per day.
- `CoverageBand.jsx`: the 14 days as cells, red where `getOncall` returned `null`, otherwise empty.
- `MemberTimeline.jsx`: one row per member — a cell is filled (accent) on a day they were the resolved on-call member, and hatched (CSS repeating-gradient, not an image) on any day that intersects one of their own `kind: 'leave'` overrides (already fetched by `Schedule.jsx`) — independent of the on-call sampling, so a leave still shows even on a day a swap or a different rotation slot meant they weren't the one scheduled anyway.

**Simulator timeline (`components/AlertTimeline.jsx`, using `Stepper`)**
- Each alert's `escalation.pages` becomes one blue step per page (role, member name, `pagedAt`) — "paged" is the unconditional fact of that step. A final terminal step caps the sequence: green ("Acknowledged by {name}, {timeToAckMin} min") when `status === 'acknowledged'` (the ack always corresponds to the *last* page in the array — `escalation.js` returns the moment an ack happens, so no later page exists), or grey ("Unacknowledged" / "No coverage") otherwise. This keeps the three requested colors meaningful: blue is always "this level was paged", green/grey is the one outcome at the end, rather than trying to mark each individual page as having "timed out" (which `escalation.js`'s pages array doesn't record per-entry — only the overall outcome).

**"Pages per member" chart (new `components/PagesPerMemberChart.jsx`, `recharts` dependency)**
- `npm install recharts` in `client/`.
- One component: takes `{ pagesPerMember, membersById }`, turns it into `[{ name, pages }]` (member names, not ids — "map IDs to names everywhere" still applies), and renders a `recharts` `BarChart`: single series (no legend needed — the chart has one measure), bar capped at 24px thick with a 4px rounded top ("data-end") per the dataviz skill's bar spec, `--accent` fill, hairline gray `CartesianGrid` (horizontal only), a `Tooltip`, and `YAxis allowDecimals={false}` since page counts are integers.
- Simulator: one chart under the existing summary/timeline, from `result.summary.pagesPerMember`.
- Compare: one chart per policy column (two single-series charts side by side, matching the page's existing two-column layout), from `result.a.pagesPerMember` / `result.b.pagesPerMember` — not one combined two-series chart, which would need a legend and categorical-pair color validation for what the page already presents as two separate columns.

**Incidents (`pages/Incidents.jsx`)**
- Each incident card's background gets a status wash using the new tokens: `triggered` → `--status-critical-bg` (red), `acknowledged` → `--status-warning-bg` (amber), `resolved` → `--status-good-bg` (green).
- A severity badge (`badge-severity-{severity}`) next to the existing `StatusBadge`.
- The event list becomes a `Stepper`, colored by *this page's own* status palette rather than the Simulator's blue/green/grey — `triggered` → red, `acknowledged` → amber, `resolved` → green — so the stepper's colors agree with the card's own row wash and the severity badge, all drawn from the same three status tokens.

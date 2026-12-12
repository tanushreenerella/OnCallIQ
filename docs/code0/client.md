Source: C:\Users\tanus\.code0\plans\oncalliq-client.md; copied Decisions and Approach sections verbatim where present.

## Approach

All paths below are under `client/`.

**Dependencies & proxy**
- `package.json`: add `react-router-dom` and `axios` as dependencies.
- `vite.config.js`: add `server.proxy['/api'] = { target: 'http://localhost:5000', changeOrigin: true }` so the app can call relative `/api/...` URLs in dev without CORS.

**API client (`src/api/index.js`)**
- One `axios` instance with `baseURL: '/api'`.
- CRUD functions (`list`/`get`/`create`/`update`/`remove`) for each resource the server exposes: teams, members, services, rotations, overrides, policies — matching the existing routes exactly (`GET/POST /resource`, `GET/PATCH/DELETE /resource/:id`).
- Team-scoped engine calls: `getOncall(teamId, at)` → `GET /teams/:id/oncall?at=`, `getGaps(teamId, from, to)` → `GET /teams/:id/gaps`, `simulate(teamId, body)` → `POST /teams/:id/simulate`, `compare(teamId, body)` → `POST /teams/:id/compare`.
- `getErrorMessage(err)` helper: reads `err.response.data.error` (the shape the server's error handler always sends) and falls back to `err.message`, so every page can render the same string in its alert box.
- None of the list endpoints take a `teamId` filter server-side (`Model.find()` with no query), so pages filter the returned arrays by `teamId`/`ownerTeamId` client-side.

**App shell (`src/main.jsx`, `src/App.jsx`, `src/components/Layout.jsx`)**
- `main.jsx` wraps `<App />` in `<BrowserRouter>`.
- `App.jsx` calls `GET /teams` once on mount, takes the first team, and renders one of: a loading state, an `Alert` (red box) on failure, an empty state if there are no teams, or the routed app once a team exists. The resolved team is passed down through `<Outlet context={{ team }} />` so page components read it with `useOutletContext()` instead of prop-drilling or a separate context provider.
- `Layout.jsx` renders a sidebar (links to `/` Overview and `/schedule` Schedule, team name header) and an `<Outlet />` for the active page. Plain CSS (`Layout.css`): fixed sidebar + fluid content area, basic dashboard look (neutral background, card surfaces, one accent color).
- Shared small components used by both pages: `components/Alert.jsx` (red box, takes a `message`), `components/Loading.jsx` (small inline loading state), `components/EmptyState.jsx` (centered "nothing here" message), `components/SourceBadge.jsx` (pill labeled "rotation" or "override" based on the oncall response's `source`).

**Overview page (`src/pages/Overview.jsx`)**
- On mount: fetch the team's members (for id → name lookups) and the team's rotation (for `coveredFor` lookups), then call `getOncall(team._id, new Date().toISOString())` for "on call now".
- "On call now" card: member name, `SourceBadge` for `source`, and — only when the response includes `coveredFor` (the rotation skipped someone on leave) — a "covering for {name}" line.
- Next-7-days strip: for each of today + next 6 days, call `getOncall(team._id, <noon UTC that day>)` (avoids midnight/DST edge cases) and render a small card per day with date, on-call name, and badge. Requests run in parallel (`Promise.all`); the strip shows its own loading/empty/error state independent of the "on call now" card.

**Schedule page (`src/pages/Schedule.jsx`)**
- On mount: fetch the team's rotation, members, and overrides (filtered client-side by `teamId`).
- `components/RotationOrder.jsx`: ordered list of `rotation.memberOrder`, resolved to member names, with the rotation `type` and `startAt`.
- `components/OverridesTable.jsx`: table of the team's overrides (member name, kind, from, to) with a delete button per row calling `DELETE /api/overrides/:id`, then refetching the list.
- `components/OverrideForm.jsx`: form to add a leave/swap override — member select (from the team's members), kind select (`leave`/`swap`), `from`/`to` datetime inputs, submit → `POST /api/overrides` with `{ teamId, memberId, from, to, kind }`. Shows the server's validation message (e.g. "to must be after from") in the shared `Alert` on a `400`, and refetches the overrides table on success.
- Both the table and the form share the page's `Alert`/`Loading`/`EmptyState` instances rather than each owning their own.

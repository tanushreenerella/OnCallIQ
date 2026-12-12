Source: C:\Users\tanus\.code0\plans\oncalliq-api.md; copied Decisions and Approach sections verbatim where present.

## Decisions

- **One Rotation per team.** The Rotation model has no "active" flag, and `/teams/:id/oncall` and `/teams/:id/gaps` each need exactly one Rotation to evaluate. Asked the user: the chosen rule is to enforce exactly one Rotation per team — `POST /api/rotations` rejects (409) a second rotation for a `teamId` that already has one. `oncall`/`gaps` then simply do `Rotation.findOne({ teamId })`. Enforced at two layers: the controller checks first (clean `409` with a clear message on the common path), and `Rotation.teamId` also gets a unique index as a backstop against a race between two concurrent creates — a index-level violation surfaces as a Mongo duplicate-key error (`code: 11000`), which the central error handler now maps to `409` as well.
- **`policyId` is required on simulate/compare, deviating from the literal spec.** The task described `POST /teams/:id/simulate` as `{alerts, responseDelaysMin}` with no policy reference. Asked the user whether to instead default to "highest `version` for the team"; they chose to require an explicit `policyId` in the body instead (and `policyAId`/`policyBId` for compare), rather than have the server guess which policy is "current". This is a deliberate deviation from the literal request body shape given, made at the user's choice.

## Approach

All paths below are under `server/`.

**Model fixes**
- `src/models/EscalationPolicy.js`: `levels` gets a `validate` that rejects an empty array; the level sub-schema's `timeoutMin` gets `min: 1`.
- `src/models/Override.js`: `to` gets a custom validator comparing against `this.from` (`to > from`). Because Mongoose only reliably sees sibling fields through `this` on full-document validation (not on `findByIdAndUpdate`), every controller's update handler loads the document, applies the new fields with `.set()`, and calls `.save()` — never `findByIdAndUpdate` — so this validator (and the model's other validators) runs correctly on both create and update.
- `src/models/Rotation.js`: `teamId` gets `unique: true` (a unique index), backstopping the controller-level one-rotation-per-team check against a create race.
- `src/app.js`: the central error handler gets a branch before its generic fallback — a Mongo duplicate-key error (`err.code === 11000`) responds `409` with a message naming the duplicated field, instead of falling through to `500`.

**Validators (`src/validators/`, Zod)**
- `common.js`: shared `objectId` schema (24-hex-char string).
- One file per resource (`team`, `member`, `service`, `rotation`, `override`, `policy`) exporting `create`/`update` schemas matching each model's fields.
- `engine.js`: query schemas for `oncall` (`at`) and `gaps` (`from`, `to`), and body schemas for `simulate` (`alerts`, `policyId`, `responseDelaysMin`) and `compare` (`alerts`, `policyAId`, `policyBId`, `responseDelaysMin`).

**Middleware**
- `src/middleware/validate.js`: `validate(schema, source)` — Zod-parses `req[source]` (`body` by default, or `query`), replaces it with the parsed value on success, or calls `next(err)` with a `400` `Error` (message built from the Zod issues) on failure, matching `app.js`'s existing central error handler (`{ error: err.message }`).

**Engine adapters (`src/utils/engineAdapters.js`)**
One place that converts Mongoose documents to the plain, string-keyed shapes the engine expects — every `ObjectId` (`_id`, `teamId`, `memberId`, `managerId`, `memberOrder[]`, `dependsOn[]`, etc.) becomes a string via `.toString()` before anything is passed to `resolver`/`escalation`/`routing`/`coverage`/`simulate`. This matters because those modules compare member ids with `===`, which silently fails between two `ObjectId` instances of the same id. Includes `toEngineRotation`, `toEngineOverrides` (carries `createdAt` through — `resolver.js`'s swap tie-break needs it), `toEngineMembers`, `toEngineServices` (`{ id: String(s._id), requiredSkill }`, matching `simulate.js`'s `findService`), `toEngineTeam`, `toEnginePolicy`.

**Controllers (`src/controllers/`)**
- `teamController.js`, `memberController.js`, `serviceController.js`, `rotationController.js`, `overrideController.js`, `policyController.js`: standard `list`/`getById`/`create`/`update`/`remove`, 404 when a lookup misses. `rotationController.create` additionally checks for an existing `Rotation` with the same `teamId` and responds `409` if one exists (the one-rotation-per-team rule above).
- `teamEngineController.js`: `getOncall` (loads the team's rotation + overrides, calls `whoIsOnCall`), `getGaps` (same lookups, calls `findCoverageGaps`, maps a thrown `RangeError` to `400`), `simulate` (loads rotation, overrides, team's members, team's services, the policy by `policyId`, calls `simulateAlerts`), `compare` (same lookups plus both policies by `policyAId`/`policyBId`, calls `comparePolicies`). Express 5 forwards rejected promises from async route handlers to the error middleware on its own, so no extra `asyncHandler` wrapper is needed.

**Routes (`src/routes/`)**
- One router per resource wired to its controller's CRUD, plus `teams.routes.js` adding `GET /:id/oncall`, `GET /:id/gaps`, `POST /:id/simulate`, `POST /:id/compare` (each behind `validate(...)` for its query/body schema).
- `index.js` mounts all of them: `/teams`, `/members`, `/services`, `/rotations`, `/overrides`, `/policies`.
- `app.js`: `app.use('/api', require('./routes'))`, added before the existing 404 handler, after the `/api/health` route.

**Tests**
- Add `mongodb-memory-server` as a devDependency.
- `tests/setup/db.js`: `connect`/`clearDatabase`/`closeDatabase` helpers around an in-memory Mongo instance.
- `tests/api.test.js` (Supertest against the exported `app`), covering: creating a team via the API with Zod validation (valid → 201, invalid body → 400); the one-rotation-per-team rule (second rotation → 409, exercising either the controller check or the unique-index/11000 path); the Override `to > from` model validation (invalid → 400); an end-to-end `oncall` check (create team/member/rotation, `GET /teams/:id/oncall?at=` returns the expected member); and an end-to-end `simulate` call (create a policy too, `POST /teams/:id/simulate` returns a summary matching what's expected for that input).

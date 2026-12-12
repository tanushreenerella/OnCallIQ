# Debugging history

## ENOSPC: disk full — 2026-12-12

**Symptom.** The C: drive reached 0 bytes free; npm installs and file writes began failing with `ENOSPC`.

**Cause and fix.** The workspace exhausted available disk space. The user freed space before this evidence run; this run checked the drive before installing and confirmed roughly 4.9 GiB available.

**Verification.** npm and documentation writes proceeded after free space was restored.

## MongoDB 8.x handshake mismatch — 2026-12-12

**Symptom.** `mongodb-memory-server`'s default MongoDB 8.3.16 binary failed the MongoDB handshake with `MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document` against the driver pinned through Mongoose 9.x.

**Cause and fix.** The server binary and driver metadata were incompatible. The API tests and the idempotency verifier pin MongoDB to 7.0.14 (`MongoMemoryServer.create({ binary: { version: '7.0.14' } })`). The CI workflow uses `ubuntu-22.04`, where that binary is available.

**Verification.** The test suite and idempotency verifier are rerun for this evidence bundle; CI also runs the test suite on the pinned runner.

## Jest API tests: Mongo client metadata — 2026-12-12

**Symptom.** The API tests had been skipped after the memory Mongo server failed its handshake under Jest, although a plain Node connection worked.

**Cause and fix.** In commit `76c9372` (2026-12-12 23:59 +0530), the diagnosis identified Jest's sandbox not supporting the driver's dynamic `import('os')`. This prevented the handshake from including the required driver metadata. The test setup injects Node's `os` module with `runtimeAdapters: { os }` when connecting Mongoose; the API tests were re-enabled.

```js
const os = require('node:os');
await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
```

**Verification.** The re-enabled API tests run in the CI workflow and are rerun for this evidence bundle.

## Express 5: sanitizer caused HTTP 500 — 2026-12-13

**Symptom.** Requests failed when `express-mongo-sanitize` tried to sanitize `req.query`.

**Cause and fix.** Express 5 exposes `req.query` as a getter-only property, while the sanitizer assigns to it. The app defines the parsed query as writable before invoking the sanitizer (`server/src/app.js`, immediately before `mongoSanitize()`).

```js
Object.defineProperty(req, 'query', { value: req.query, writable: true, configurable: true, enumerable: true });
app.use(mongoSanitize());
```

**Verification.** The health endpoint returns normally and the server test suite exercises API requests without the prior 500.

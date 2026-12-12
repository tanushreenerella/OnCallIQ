# ADR 0003: Idempotent alert intake with a unique index

**Status:** Accepted

## Context
Monitoring systems retry. The same alert can arrive many times, sometimes at the same moment. Checking 'does an incident exist?' before inserting is not enough: two concurrent requests can both see 'no' and both insert.

## Decision
Each alert carries an `idempotencyKey`. A **unique compound index on `{teamId, idempotencyKey}`** plus an atomic upsert guarantees one incident per key per team. Keys are team-scoped so two teams can use the same external ID.

## Consequences
`npm run verify:idempotency` fires 10 identical alerts concurrently, 5 times, and asserts exactly 1 incident each time. With the index removed it fails 10/10, proving the index is what makes it safe.

# ADR 0006: Versioned escalation policies and an explicit policy ID for simulations

**Status:** Accepted

## Context
Simulations compare policies; if editing a policy overwrote it, past comparisons and incidents would no longer match the rules they used. The server also shouldn't guess which policy a simulation means.

## Decision
Editing a policy saves a **new version** and leaves the old one intact; new alerts use the latest version. `/simulate` and `/compare` require explicit `policyId` / `policyAId` + `policyBId`.

## Consequences
Reproducible simulations and an honest history. Slightly more verbose request bodies.

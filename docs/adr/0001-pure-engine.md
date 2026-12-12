# ADR 0001: Keep business rules in a pure engine

**Status:** Accepted

## Context
Scheduling, routing, escalation, coverage, simulation and fairness rules are needed by live incidents, by the simulator and by analytics. If they lived inside controllers, they would be hard to test and the simulator could drift from real behaviour.

## Decision
All rules live in `server/src/engine/` as plain functions: no Express, no Mongoose, no `Date.now()`. Time is always passed in. Controllers load data, convert it with `utils/engineAdapters.js` (ObjectIds become strings, because the engine compares IDs with `===`), call the engine and return the result.

## Consequences
Fast, deterministic tests (including property-based tests). The simulator reuses the exact production code. Cost: an adapter layer is needed between Mongoose documents and the engine.

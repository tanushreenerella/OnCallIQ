# ADR 0002: One rotation per team

**Status:** Accepted

## Context
`/oncall` and `/gaps` need exactly one rotation to evaluate. The model had no 'active' flag, and a team could end up with several rotation records, making the result depend on which one was read.

## Decision
Enforce one rotation per team: the controller returns 409 if one exists, and a **unique index on `Rotation.teamId`** backs this up, because two concurrent requests could both pass the controller check. Duplicate-key errors (Mongo code 11000) map to 409. Edits go through PATCH.

## Consequences
Results are unambiguous. Layered or follow-the-sun rotations are not supported yet (future work).

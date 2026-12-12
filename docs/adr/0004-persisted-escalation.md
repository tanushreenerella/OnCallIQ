# ADR 0004: Persist escalation deadlines; transition with conditional updates

**Status:** Accepted

## Context
A live incident must escalate if nobody acknowledges in time. An in-memory `setTimeout` disappears if the server restarts.

## Decision
Each incident stores its `level` and `escalateAt` deadline. Overdue incidents are advanced by `engine/advanceIncident.js` (pure) and saved with a **conditional update** that matches the expected status and level. Acknowledge and resolve use the same pattern (`findOneAndUpdate` with `{status, level}` in the filter).

## Consequences
Escalation survives restarts, and applying the same transition twice is harmless: the second update matches nothing and returns a 409 'incident changed, retry'.

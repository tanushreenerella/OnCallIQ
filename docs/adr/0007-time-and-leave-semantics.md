# ADR 0007: UTC time, half-open intervals, leave checked at alert time

**Status:** Accepted

## Context
Shift handovers and override edges must have one unambiguous answer at the exact boundary. Escalation also needs a single reference time for 'who is on leave'.

## Decision
All times are stored and computed in **UTC**. Overrides use half-open intervals `[from, to)`: at exactly `from` the override applies, at exactly `to` it doesn't. Swaps beat the rotation; leave skips to the next available member (`coveredFor` records who was skipped). Equal `createdAt` ties between swaps are broken deterministically. During escalation, leave is checked at the alert's `firedAt`, and a skipped level still uses up its timeout.

## Consequences
Every boundary has a test. Members' timezones are not yet used for display.

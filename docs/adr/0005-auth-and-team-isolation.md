# ADR 0005: Cookie-based JWT and strict team isolation

**Status:** Accepted

## Context
The app is multi-tenant: each sign-up creates a team. Team A must never see or change Team B's data, and engineers must not change configuration.

## Decision
JWT stored in an **httpOnly cookie** (not readable by page scripts), 24-hour expiry, bcrypt-hashed passwords. Every query is scoped to `req.user.teamId`; another team's resource returns **404** (not 403), so the API doesn't reveal that it exists. Role checks (`requireRole('admin')`) protect configuration writes; engineers can manage only their own overrides and act only on incidents they were paged for. Login and sign-up are rate-limited.

## Consequences
Tested by API tests, including 'Team A cannot read Team B's incident'. Behind a proxy, `trust proxy` must be configured for per-client rate limits.

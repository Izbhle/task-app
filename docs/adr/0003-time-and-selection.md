# 0003 · Calendar rules and deterministic selection

Accepted · 2026-12-27

## Context

An important deadline can fall outside an available time window. A phone may stay closed over several weeks, daylight-saving changes or a calendar year boundary.

## Decision

Inject an epoch-millisecond clock into the store. Pass time explicitly to domain functions. Use local calendar strings for availability, date-only deadlines and Mondays. A date alone expires at the next local midnight. A timed deadline is a fixed instant. Windows include their start and exclude their end. Represent overnight windows with two profiles. Search the preceding weekly cycle for the latest nonempty interval ending by the deadline. Reject impossible task dates. Confirm linked profile changes that cause immediate expiry.

The 48-hour lead is elapsed time. Only important tasks use this temporary rank. Preserve the regular priority and manual order beneath it. For automated draws intersect selected places and ticket places, then accept any applicable time profile. Pick the first match. Manual acceptance bypasses availability but cannot bypass expiry.

Each intention has a local Monday cursor. Snapshot the actual goal and notes on completion or suspension, keyed by intention and week. Advance the cursor only forward. Fill skipped open weeks as suspended and reset the override every Monday. Never recreate deleted entries. Reconcile at startup, foreground, time boundaries and around each change.

## Alternatives and consequences

Fixed seven-day millisecond steps drift across daylight-saving changes. Server jobs would need connectivity. Local reconciliation catches up after sleep without counting on a background process. The device clock is authoritative. A rollback keeps the most advanced intention week. JavaScript Date resolves ambiguous local times using the platform's standard behavior.

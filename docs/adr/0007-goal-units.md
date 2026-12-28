# 0007 · Units per goal period

Accepted · 2026-12-28. Updates the storage contract in [0005](0005-goal-intervals.md).

## Context

An intention can require several sessions within one calendar period. The text target remains free-form. A user can adjust this period independently of the recurring default.

## Decision

Use the same 1–50 range for all frequencies. Store a positive integer default, a nullable period override and a completed count on the goal. The same rules apply to every frequency. Each unit is an undoable transaction. The final unit closes the goal and snapshots the count and total. Skipping and expiration preserve partial progress. The next boundary clears progress and the override.

Keep at least one unit outstanding while open. When a lower default would complete a goal implicitly, preserve its current target until reset. A finished goal keeps its original total even if the default changes. Changing frequency preserves progress.

Dexie and JSON v3 upgrade v2 goals and history to one unit, completed only for Erledigt. The v1 reader first converts to v2. Validate counts and archive consistency on import. Export before upgrading because older builds cannot open a v3 workspace.

## Alternatives and consequences

A record per unit would preserve timestamps but would add storage and reconciliation work. A counter supports the requested progress and one archive entry per period. It cannot provide a timeline of individual units.

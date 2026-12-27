# 0002 · IndexedDB, atomic changes and portable backups

Accepted · 2026-12-27

## Context

A draw changes several related entities at once. An interrupted write, stale form or failed import must preserve the previous consistent state.

## Decision

Use Dexie over IndexedDB. Database izbhle-task-app, schema version 1, table workspace, one record with id 1, revision and complete state. Read the committed state inside a read/write transaction, compare the expected revision, reconcile the clock, apply one change, reconcile again, validate with Zod and persist only changed data. Show success after commit. Forms keep the originating revision. Conflicts require reopening the affected editor. Undo keeps inverse changes in memory and rejects incompatible changes.

Use stable UUIDs and independent history snapshots. Store manual ranks and confirmed selection. Export a readable JSON envelope with format, version, exportedAt and data. Validate before confirmation, then replace atomically. Reject unrecognized versions. This first version has no earlier migration. For a schema change, add an explicit Dexie upgrade and an import adapter for supported older backups, keep a synthetic fixture and test both success and rollback. Never clear a database on upgrade failure.

## Alternatives and consequences

localStorage lacks multi-window transaction isolation. Separate indexed tables scale better for large archives. One document keeps the first release and restore path auditable, at the cost of reading and validating the full history. Measure latency on long archives before increasing scope. Exported JSON is unencrypted. IndexedDB is isolated by origin, so projects on the same Pages hostname must be trusted.

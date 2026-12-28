# 0005 · Calendar periods per goal

Accepted · 2026-12-28. Supersedes the weekly-only goal rule in [0003](0003-time-and-selection.md) and updates the storage version in [0002](0002-local-database.md).

## Context

Daily, weekly and monthly intentions coexist on Aktuell. A reset must leave unrelated goals, active tasks, ordering and history alone. A goal can change frequency while open or after a result is already recorded.

## Decision

Store the active frequency and the local start date on each goal. Use local civil midnight, Monday midnight and midnight on the first of a month respectively. Compute the next boundary from calendar dates. On foreground, startup, midnight and around writes, reconcile every elapsed period of each goal in order. Snapshot an unfinished period as Ausgesetzt at the last millisecond before its boundary. Clear the override and period notes when the next period starts. Never move a cursor backward.

- A new goal starts open. Weekly is the default.
- An open goal adopts an edited frequency immediately. Keep its temporary target and notes, leave history alone and start the new interval on the edit date. A clock rollback cannot move the cursor earlier.
- A completed or skipped goal stays closed. Store the requested frequency and new default target together until the old schedule's next reset. Selecting the original frequency cancels a pending change. The first new interval may be short. For example, a daily goal switching to monthly on January 31 resets again on February 1.
- The identity of each snapshot remains goal ID plus actual start date. Store its frequency for display after later edits or deletion. Reminders are opt-in and dismissed independently per calendar frequency.

## Migration and tradeoffs

Dexie schema 2 upgrades existing weekly records in one transaction. The JSON v1 reader uses the same converter. Keep historical IDs, status, rank, overrides, notes, settings and weekly reminder state. New daily and monthly reminders default off. Write v2 backups only. A v1 build cannot read a v2 database or restore v2 files.

A global board reset would incorrectly reopen finished goals with longer periods. Fixed elapsed times would drift across daylight-saving changes and variable month lengths. Per-goal processing costs one iteration per missed interval. Monitor storage and catch-up time for users with many daily goals.

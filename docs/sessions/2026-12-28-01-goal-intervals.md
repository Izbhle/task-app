# 2026-12-28 · 01 · Independent goal schedules

## Starting point

feature/goal-intervals from main at 2ed9a26. The owner requested daily, weekly and monthly goals. They chose immediate changes for open goals and the existing next reset for finished goals. See T12–T14, T17 and T18 in [acceptance](../acceptance.md).

## What changed

- src/domain/calendar.ts and changes.ts replace Monday-only advancement with per-goal calendar resets. Preserve overrides and notes on an open edit. Queue a new frequency and standard together when a goal is completed or skipped. Leave unrelated tasks and goals alone.
- src/domain/model.ts and src/data/ migrate Dexie and JSON v1 to v2. Weekly remains the default. Old backup imports and weekly history IDs are preserved. [ADR 0005](../adr/0005-goal-intervals.md) records the first short period after a frequency change, migration and rollback constraints.
- src/ui/ adds the frequency selector, next reset date, German labels, archive ranges and separate optional reminders. The narrow editor stacks the three choices. README.md and AGENTS.md describe the new behavior. The owner prefers GitHub review without desktop previews. This preference is recorded in AGENTS.md.

## Verification

Debian 13, Node 24, Europe/Berlin fixtures. npm run check passed formatting, lint, 29 Vitest cases, strict types and the build. npm run e2e passed all 22 Chromium and WebKit runs. Domain and migration cases cover leap days, DST, clock reversal, catch-up, open and finished edits, failed upgrade rollback and backup compatibility. Browser scenarios exercise local midnight while offline. The reminder test initially checked the switch before the database commit. It now waits for the checked state after each click.

The first PR run exposed a race in the deferred schedule test. Wait for the saved schedule before reload and for the empty board before advancing the clock. The revised test passed four consecutive runs per browser.

For the local upgrade check, serve the previously released 1f1b42e build and this branch in sequence at the same /task-app/ origin. Open a controlled v1 window, set a weekly override and leave a new draft open. Request a worker update, verify the draft stays while the new worker waits, close the old client and reopen. Check the migrated goal again offline. Chromium and WebKit passed. A WebKit run timed out during fixture setup while other browsers ran. An isolated rerun with reduced motion passed. This feature was not published.

## Next session

Export a v1 backup before any rollout. Verify the upgrade in installed iOS Safari, test VoiceOver and a real foreground transition across midnight. A v1 build cannot read an upgraded v2 database. Check long daily histories before changing the storage approach.

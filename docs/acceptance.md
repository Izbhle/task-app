# Acceptance ledger

Initial scaffold · 2026-12-27. The IDs follow the German handover v1.0. Vitest runs against a controlled clock in Europe/Berlin and fake IndexedDB. Playwright runs the built /task-app/ site on Linux Chromium and WebKit. “Nicht geprüft” means at least one required scenario remains open. Partial evidence is included. This ledger does not certify iOS or WCAG conformance.

| ID  | Status        | Evidence and remaining work                                                                                                                                                          |
| --- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T01 | Bestanden     | Title-only defaults, empty install and offline restart.                                                                                                                              |
| T02 | Bestanden     | Select a place, cancel, reopen and verify empty selection. Confirmed draws persist selection in the transaction.                                                                     |
| T03 | Bestanden     | Multiple place and profile unions, inactive hours and empty selection in rules tests.                                                                                                |
| T04 | Nicht geprüft | Keyboard reordering survives reload. Priority boundary covered in rules. Physical touch drag remains open.                                                                           |
| T05 | Bestanden     | Wednesday 16:59 and 17:00, Friday expiry and ordinary flag case.                                                                                                                     |
| T06 | Bestanden     | Overlapping profiles, earlier window after edit and invalid start.                                                                                                                   |
| T07 | Bestanden     | Draw result checks warning and alternative, unmatched case and empty list. Accessible visual presentation still needs device review under T19.                                       |
| T08 | Bestanden     | Earliest critical first, simultaneous writes and browser double activation.                                                                                                          |
| T09 | Nicht geprüft | Manual future availability override and multiple active tasks passed. Repeat full mixed location, profile and critical sequence.                                                     |
| T10 | Bestanden     | Direct acceptance, notes, cancellation and inverse write with no duplicate.                                                                                                          |
| T11 | Bestanden     | Weekly goal before active task in browser, critical and acceptance ordering in rules.                                                                                                |
| T12 | Bestanden     | Daily, weekly and monthly units, 1–50 picker, overrides, undo and resets. Frequency changes apply immediately when open and at the old reset when closed.                            |
| T13 | Bestanden     | Missed weeks and months, repeated open, clock reversal, deleted history and mixed schedules.                                                                                         |
| T14 | Nicht geprüft | Partial ISO weeks, week 53, leap day, 23/25-hour days, skipped midnight and shared or independent resets passed. Suspend and resume a real device over a boundary.                   |
| T15 | Nicht geprüft | Linked removal, archive labels and undo with restored selection passed. Verify replacement and immediate expiry confirmation on-device.                                              |
| T16 | Nicht geprüft | Undo after cancellation, expiry and consecutive goal units passed in Chromium. Verify full timeout and pause on assistive focus.                                                     |
| T17 | Bestanden     | Download, cancel, restore, unknown version, bad references and write rollback. IndexedDB and backup v1/v2 to v3 migration, failed upgrade rollback and v3 round-trip passed.         |
| T18 | Nicht geprüft | Offline cold start and draw passed on public Pages in Chromium and WebKit. Local v1 → v2 worker update with a draft open passed on both engines. Still need an installed iPhone run. |
| T19 | Nicht geprüft | Keyboard open, focus, Escape and return, 320px dark theme at 120% and an axe smoke check passed. Verify VoiceOver, larger fonts, contrast and focus across all dialogs.              |
| T20 | Bestanden     | HTML-like text rendered literally and persisted. Offline flow checks request origin, path and absence of test payload.                                                               |

The language scenarios in `tests/language.spec.ts` exercise T01, T12, T18 and T19 in the production preview. They cover switching between German and English, English board and dialog labels, English date and archive labels, preserved user content, and restarting and switching offline. The installed iPhone checks above remain open.

The native task picker scenarios in `tests/date-reset.spec.ts` cover saved start, deadline and time removal, empty native inputs, silent clearing followed by blur, and preservation of the date and importance after removing only the time (T05–T06, T19). They also simulate iPhone Reset events to check that the focused field ends editing. Verify that the OS picker itself closes and check VoiceOver on an installed iPhone.

The offline language scenario also checks the running app version in both languages after a cold start (T18). Its expected value comes from the same verified release tag as the build when the release workflow runs.

The offline completion scenario in `tests/app.spec.ts` checks the open square and checked square on task cards and the checked square on the archive tab (T10, T19).

## Environment-aware testing (proposed)

T01, T17, T18, T19 and T20: environment configuration and persistence tests verify the fixed production IDs, invalid/foreign/path-mismatched config rejection, separate storage and migration, cross-environment backup rejection and same-origin coexistence. Browser scenarios check TEST identity and RC version, manifest and icons, identical application bundle, distinct worker scopes and caches, independent tasks and language after offline cold start. Deployment dry-run tests verify strict receipt/legacy patch validation, exact pinned snapshot fallback, untouched stable files during test composition, stale state rejection, candidate acceptance and byte-identical application assets at promotion. Exact composed-site deployment smoke verifies both tagged and retained versions and offline scopes before upload. Legacy routing regression models old/new navigation predicates. A workflow guard checks historical rerun protection and rejects job replays. Actual iPhone and live deployment remain unverified. The first legacy worker navigation hazard and local routing patch activation were reproduced with the rebuilt v0.4.4 artifact; there is no authorized live bootstrap yet.

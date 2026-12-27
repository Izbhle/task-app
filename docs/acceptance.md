# Acceptance ledger

Initial scaffold · 2026-12-27. The IDs follow the German handover v1.0. Vitest runs against a controlled clock in Europe/Berlin and fake IndexedDB. Playwright runs the built /task-app/ site on Linux Chromium and WebKit. “Nicht geprüft” means at least one required scenario remains open. Partial evidence is included. This ledger does not certify iOS or WCAG conformance.

| ID  | Status        | Evidence and remaining work                                                                                                                                             |
| --- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T01 | Bestanden     | Title-only defaults, empty install and offline restart.                                                                                                                 |
| T02 | Bestanden     | Select a place, cancel, reopen and verify empty selection. Confirmed draws persist selection in the transaction.                                                        |
| T03 | Bestanden     | Multiple place and profile unions, inactive hours and empty selection in rules tests.                                                                                   |
| T04 | Nicht geprüft | Keyboard reordering survives reload. Priority boundary covered in rules. Physical touch drag remains open.                                                              |
| T05 | Bestanden     | Wednesday 16:59 and 17:00, Friday expiry and ordinary flag case.                                                                                                        |
| T06 | Bestanden     | Overlapping profiles, earlier window after edit and invalid start.                                                                                                      |
| T07 | Bestanden     | Draw result checks warning and alternative, unmatched case and empty list. Accessible visual presentation still needs device review under T19.                          |
| T08 | Bestanden     | Earliest critical first, simultaneous writes and browser double activation.                                                                                             |
| T09 | Nicht geprüft | Manual future availability override and multiple active tasks passed. Repeat full mixed location, profile and critical sequence.                                        |
| T10 | Bestanden     | Direct acceptance, notes, cancellation and inverse write with no duplicate.                                                                                             |
| T11 | Bestanden     | Weekly goal before active task in browser, critical and acceptance ordering in rules.                                                                                   |
| T12 | Bestanden     | Weekly override, immediate snapshot, unchanged template and next open week.                                                                                             |
| T13 | Bestanden     | Four-week catch-up, repeated open, clock reversal and deleted history.                                                                                                  |
| T14 | Nicht geprüft | ISO week 53 and 23/25-hour local days passed. Suspend and resume a real device over a boundary.                                                                         |
| T15 | Nicht geprüft | Linked removal, archive labels and undo with restored selection passed. Verify replacement and immediate expiry confirmation on-device.                                 |
| T16 | Nicht geprüft | Undo after cancellation and expiry passed. Verify full timeout and pause on assistive focus.                                                                            |
| T17 | Bestanden     | Download, cancel, restore, unknown version, bad references and write rollback. Version 1 is the first format, no older migration exists.                                |
| T18 | Nicht geprüft | Offline new page, draw, edit and restart passed on both engines. Still need a two-release update and installed iPhone run.                                              |
| T19 | Nicht geprüft | Keyboard open, focus, Escape and return, 320px dark theme at 120% and an axe smoke check passed. Verify VoiceOver, larger fonts, contrast and focus across all dialogs. |
| T20 | Bestanden     | HTML-like text rendered literally and persisted. Offline flow checks request origin, path and absence of test payload.                                                  |

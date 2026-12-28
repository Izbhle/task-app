# 2026-12-28 · 06 · Unit controls and progress

## Starting point

feature/goal-units at 02311c3, PR #3. The owner requested a segmented bar, an adjacent count, step buttons and a native number picker. The final choice was a single maximum of 50 for every schedule. See T12, T17 and T19.

## What changed

- src/ui/GoalUnits.tsx provides a native select with 44px step controls and a visual segment per unit. The adjacent text communicates progress without relying on color. Boards.tsx and controls.tsx show it on the active card and in archive details. Single-unit cards keep the existing layout.
- Editors.tsx uses the picker for both defaults and temporary counts. The current minimum stays one above the number completed. src/domain/model.ts applies the same upper bound to all counts, including restored backups. Updated [ADR 0007](../adr/0007-goal-units.md) before the first v3 release.

## Verification

Linux, Node 24. npm run check covered formatting, lint, 38 unit tests, strict types and build. npm run e2e passed 24 runs across Chromium and WebKit. tests/periods.spec.ts exercises native selection, step buttons, limits, undo and reset. In a separate WebKit run at 320px with dark mode and 120% text, the 50-unit card fit without horizontal overflow. After one completion the picker offered 2–50. Inspected WebKit captures of both editors, partial progress, the last unit and the archive at 390px. No publication.

## Next session

Check the OS picker presentation and VoiceOver on a physical iPhone before release. Export a backup before the v3 upgrade.

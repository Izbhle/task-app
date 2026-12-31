# 2026-12-31 · 06 · Themed notification stack

## Starting point

Issue #21; implementation follows the exact merged automatic-update baseline (#20) at f790be0898cd9c4c5f739ab3f81231d83a53ba59. The existing fixed-position MUI Snackbar uses a default inverse color palette and a narrow top offset; only the head of the undo queue is rendered. Improve theme, safe-area placement and concurrent message readability (T07, T16, T19).

## What changed

- `src/ui/Notifications.tsx` presents a bounded, scrollable in-flow stack below the safe-area-aware app header. Theme paper/text colors, compact actions and preserved touch targets replace the inverse default Snackbar content.
- `src/ui/App.tsx` renders the stack before the scrolling board. `src/ui/useWorkspace.ts` exposes the pending notices and dismisses by stable key without changing the existing newest-first inverse queue, invalidation of earlier same-goal inverses or informational replacement. Only the head has Undo and its existing MUI timeout/pause behavior; queued notices retain independent dismissal. The automatic-update guard continues to see the newest pending inverse.
- The localized region label and canonical user-facing v0.7.1 release note are bundled for German and English. No persistence schema, worker routing, environment or infrastructure change.

## Verification

New Playwright tests cover themed 320px enlarged-text layout, non-overlapping notification rows, independent dismissal, actionable inverse order and informational expiry; the existing consecutive-unit Undo regression remains required. Run the exact-head CI checks and report results separately. The installed iPhone appearance and the genuine v0.7.0 → v0.7.1 auto-update remain Tester acceptance checks. No device result or deployment is claimed.

## Next session

The Closer must deploy and verify the exact automatic-update baseline in TEST before merging this follow-up, then deploy the selected regular follow-up tag to TEST and verify both issues on the actual installed iPhone before production promotion. No deployment from Developer.

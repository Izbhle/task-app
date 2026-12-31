# 2026-12-31 · 07 · Floating themed toasts

## Starting point

Issue #24, v0.7.1 at `c00ae45c87b19a30aed1ebaa00dd3de5f5a38ea0`. The in-flow notification stack moved the board and discarded earlier informational messages. Restore floating toasts, retain the themed colors, and let notices coexist and expire independently (T07, T16, T18, T19).

## What changed

- `src/ui/App.tsx` and `src/ui/style.css` provide a relative board area; `src/ui/Notifications.tsx` overlays the foot of it with individual themed Snackbar rows, without reflowing or obscuring the header and navigation. The bounded stack scrolls if necessary and leaves non-toast hit areas transparent. Measured trailing scroll clearance and focus reveal keep otherwise-covered controls reachable even on a short board with a permanent Undo.
- `src/ui/useWorkspace.ts` retains notices independently while preserving newest-first inverse safety and same-goal invalidation. Each toast keeps its original duration, focus/hover pause and fade; only the newest pending inverse offers Undo. The automatic-update guard checks every pending inverse.
- `src/domain/releaseNotes.ts` adds the canonical localized v0.7.2 note. No persistence, worker routing, environmental or infrastructure change.

## Verification

The exact-head CI must run the full check and Chromium/WebKit suites. Regression cases cover floating layout without board reflow in both themes at 320px with enlarged text, actual pointer hit testing and keyboard focus reveal on a short board, independent notice expiration, undo ordering and the worker guard when an informational toast is newer than an inverse. Actual installed iPhone visual and interaction acceptance remains required; no device result or deployment is claimed.

## Next session

Tester verifies the exact next regular tag in TEST and requests only real-device toast appearance/stack behavior before promoting the same accepted tag to production.

# Safe automatic PWA updates · 2026-12-31

Base: c57a1ee5f09b917252f9da17f018224e25a83406 (v0.6.0). Issue #20.

- `src/worker.ts`: explicit foreground/online checks, bounded idle guard, observe waiting/activated worker, safe current-page reload; first install stays quiet.
- `scripts/package-site.mjs`, `scripts/safe-worker-update.mjs`: append exact-scope sole-client activation guard to generated workers.
- `src/ui/App.tsx`, `useWorkspace.ts`, `updateSafety.ts`, `Settings.tsx`: protect dialogs, pending transactions, undo, backup picker/read/export.
- Canonical localized release note planned for v0.7.0. README/ADR 0013 document the new behavior.
- Local `npm run check` passed (52 Vitest and 19 script tests, formatting/lint, TypeScript and build). Playwright browser download returned HTTP 403 in the cloud environment; Chromium/WebKit browser execution requires exact-head GitHub CI. The new browser tests use actual packaged versions with distinct executable bundle markers and entry filenames on a disposable loopback; no physical-device claim. Independent review requested bounded interrupted-reload recovery and deterministic tests for overlapping operations, delayed writes, late input/controller changes and bounded retry. These regressions are included; re-review and exact-head CI remain required.
- Physical device limitation: current installed v0.6.0 may need one final manual reopen. A real iPhone automatic transition requires v0.7.0 already installed in TEST, then the next regular version deployed to TEST. Confirm a dirty editor is preserved across discovery and that saving/cancelling allows eventual automatic update; confirm exact new version, synthetic data and offline restart. No production change before all included acceptance cases pass.

Next: independent review and exact-head automated checks, then Closer's two-version TEST acceptance.

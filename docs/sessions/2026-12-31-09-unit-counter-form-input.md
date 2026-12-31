# 2026-12-31 · 09 · Match the unit counter to form inputs

## Starting point

Issue #26 returned after v0.7.3 TEST at `dcf289d968565754f745b493633109c0898b4588`. The themed counter used goal-card rather than ordinary form-input colors. The owner clarified that this is a platform-independent form component mismatch, not a native iPhone picker behavior issue (T12, T19). Production remains v0.7.2.

## What changed

- `src/ui/GoalUnits.tsx` uses MUI's standard outlined native select with neutral action icons. It keeps the native number choices, scheme-aware options, full-width label/hint, focus/disabled states and stepper behavior; progress, domain, storage, undo and worker behavior are unchanged.
- `tests/periods.spec.ts` compares the actual adjacent ordinary input in both editors/themes at 320px rather than an assumed violet palette. The test exercises neutral text/background, normal/hover/focused outlines, arrow and action colors, disabled bounds, selection and persisted period override.
- `src/domain/releaseNotes.ts` records the corrected localized v0.7.4 note and retains immutable v0.7.3 history. `docs/acceptance.md` records the corrected acceptance reference.

## Verification

Run the exact PR head's full check and Chromium/WebKit browser suite in GitHub Actions under CI-only verification. Prettier and diff whitespace checks passed on all five changed paths. Native select behavior remains unchanged; the correction targets the app-rendered form component. No production release is claimed.

## Next session

Tester verifies the exact next regular tag in TEST before promotion. Reconcile the separate semantic color guide with the ordinary form-input role established by the corrected implementation.

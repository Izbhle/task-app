# 2026-12-31 · 08 · Unit counter colors

## Starting point

Issue #26, v0.7.2 at `b2018ce6ecf95f912c637f16afba63db2648ae17`. The editable unit counter's stepper and number field use different surfaces. Match the shared −/number/+ control to the goal palette in both editors (T12, T19).

## What changed

- `src/ui/GoalUnits.tsx` uses the existing goal tint and secondary foreground for the entire editable counter in light/dark mode. The native select retains its theme-aware options, color scheme and focus outline; the MUI controls retain their disabled states.
- `tests/periods.spec.ts` covers the palette and counter behavior in both goal editors at 320px, including persisted period overrides.
- `src/domain/releaseNotes.ts` adds the canonical localized v0.7.3 note; `docs/acceptance.md` records the test coverage. No progress-bar, domain, storage, undo or worker change.

## Verification

Run the exact PR head's full check and Chromium/WebKit browser suite in GitHub Actions under the CI-only small-task procedure. Prettier and `git diff --no-index --check` passed on all five changed paths; local builds and browser execution are deferred to the authorized CI route. Actual installed iPhone rendering of the control and native picker sheet cannot be established by computed CSS alone; no device result or release is claimed.

## Next session

Tester verifies the exact next regular tag in TEST and requests a brief real-iPhone check of the unit counter appearance and selection before promoting the same accepted tag.

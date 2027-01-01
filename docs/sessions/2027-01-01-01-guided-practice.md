# 2027-01-01 · 01 · Guided practice and names

## Starting point

Issue #31, base `8c9c01a424ef666604101e509c55e26ef3235202`. New users had only empty-state instructions. The owner requested an interactive first-start journey through the real app and independent blind naming checks.

## Scope and changes

- Four original German/English blind assessments inferred the tabs but confused the actual deterministic selection with random selection, a preview, a sequence advance or a work assignment. The planned list sounded scheduled; the German archive sounded success-only. Time profiles and goal count terminology varied. Candidate and refined blind checks confirmed that task pool/Archive, explicit one-time matching/moving/creating actions, recurring time windows and baseline/current target counts communicate the intended effects more clearly. A further independent bilingual check distinguished adding to the pool from planning and confirmed the destination in the acceptance toast. Keep identifiers, scheduling rules and data contracts unchanged; add short context to remaining inherent ambiguities (why an automatic match is eligible, what constitutes the final possible window).
- `src/ui/Onboarding.tsx` holds the maintained chapter IDs, localized practice fixtures and accessible walkthrough. `App.tsx`, `Settings.tsx` and `controls.tsx` reuse live screens and forms with isolated temporary practice state, a welcome, skip/finish/replay and protective external-effect boundaries. The actual workspace and its normal update safety remain separate.
- `src/data/store.ts` shares validated transaction and inverse logic with practice, and records the installation marker on its existing local row, separate from backup State. See ADR 0014. `src/i18n/{de,en}.ts` implements the revised labels and journey copy; `src/domain/releaseNotes.ts` is the canonical v0.8.0 feature note.
- Existing browser cases explicitly dismiss the welcome when onboarding is not the subject; the mixed-version deployment smoke retains selectors for the old and new labels. New tests exercise the maintained journey and data, preference, offline and worker boundaries.

## Verification

The local repository check passed (58 Vitest tests, 19 release-control/worker tests, strict lint/format and packaged build). The system Chromium wrapper exists but its binary is absent, so local browser tests cannot launch. Keep exact-head Chromium/WebKit CI and independent review mandatory, with no claimed local browser result. Actual iPhone acceptance remains a separate hardware question. No deployment or device result is claimed here.

Independent review of the first PR head found a competing release-notes dialog when an interrupted first installation resumes with an old version preference, and missing keyboard focus restoration after leaving practice. Corrected first-run automatic What's New suppression while preserving version baseline and explicit history, restored first-start completion/skip focus to the real board heading and replay focus to its Settings trigger, and added browser regressions for both along with direct language/badge guards. Initial exact-head CI run 53074266453 passed 58 Vitest, 19 release checks and 84 Chromium/WebKit scenarios (two deployment-only skips); that result does not cover the review corrections. Require the corrected head's new review and CI.

## Next session

Review the exact feature head and required CI, correct findings on the same branch, then hand the accepted merged revision to the Tester under the approved release workflow.

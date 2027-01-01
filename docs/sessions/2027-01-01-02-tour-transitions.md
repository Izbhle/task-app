# 2027-01-01 · 02 · Guided page transitions

## Starting point

Returned issue #31 after the exact v0.8.0 TEST candidate, base `29003fdc6341e0df71ef6ff49555531ac86da3ce`. The user accepted the tour's general experience but wanted screen changes signposted at the actual destination rather than instant transitions. Production still serves v0.7.5; the rejected candidate remains immutable.

## Scope and changes

- `App.tsx` now separates a requested tour chapter from arrival. On first entry, Next or Back, if the requested screen differs, keep the current view/step and highlight the actual tab or Settings gear. Selecting the destination advances the chapter; there is no delay or forced selection trap. Other navigation stays available, and visiting a different tab does not count as arrival. Same-screen progression remains immediate. At a pending cue, exit stays available and cancel returns to the current explanation without an automatic screen change. `Onboarding.tsx` and the existing bilingual catalog provide visible destination names, explicit directions and accessible description/focus using the established primary outline and subtle action surface roles.
- Independent blind German and English readers correctly inferred that they should activate the outlined tab/gear to move and that the tour continues on its destination. Both found generic "Stay here" ambiguous; the cue instead offers an explicit return to the numbered current step. No new state, backup or app environment contract, real data path, or native control change.
- Updated the maintained `tests/onboarding.spec.ts` journey to assert the old view/step and sole actual highlighted control before activation, verify both modes' role colors, keyboard movement, cancel, wrong-tab exploration, same-screen progression and offline replay. Extended the worker scenario to protect the initial pending cue, and retained isolation, update and pending-first-run regressions.
- Added the canonical v0.8.1 localized correction in `src/domain/releaseNotes.ts`; the v0.8.0 onboarding/naming notes still accurately describe the cumulative functionality delivered by the corrected version. The immutable earlier candidate and historical deferred changelog discussion are unchanged.

## Verification

Local repository check passed (59 Vitest, 19 release/worker tests, strict lint/format and packaged build). The system Chromium binary remains absent; the established cloud local browser limitation does not waive mandatory exact-head Chromium/WebKit CI. No hardware observation or deployment is claimed here.

Independent review of the first correction head identified two bypasses: an ordinary action reaching the target route could advance the chapter, and cancellation after exploring another screen could leave the current explanation over the wrong screen. The exact initial CI run 53120973499 passed 59 unit, 19 release checks and 86 browser scenarios (two deployment-only skips), but did not cover those combined paths. Corrected the transition to require activation of the actual highlighted control even when its route is already current; cancellation now guides a return from an explored screen. Added full-journey regressions for the Settings checkmark, direct task creation and cancellation after wrong-tab exploration. A new review and exact-head CI are mandatory.

## Next session

The Tester verifies exact main, deploys a new regular candidate to TEST, rechecks applicable acceptance including the physical device transition interaction that failed before, and promotes only after all required cases pass.

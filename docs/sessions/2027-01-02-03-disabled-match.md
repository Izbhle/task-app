# 2027-01-02 · 03 · Inactive matching action

## Starting point

Issue #68, exact `090928100f340be388d7e3113b5c5442581c904c`, actual v0.8.9. Owner wants an inactive action stating no tasks are available, superseding #63's no-match Save places.

## What changed

- Native disabled primary button gives concise distinct no-match/empty conditions in DE/EN, rather than a duplicated message and active Save places. Guard at actual handler independently rejects no candidate; no save, preference change or notification. Keep place controls and pure reactive preview; same exact named choice, transactional identity/title and held-activation guards. Pending critical warnings remain visible in dialog based on selected draft places, without changing real workspace.
- Real component tests exercise no-match/empty, disabled physical and native click, lack of keyboard focus, unchanged full synthetic workspace row, draft places canceled without persistence, re-enable via places/time and actual named activation in both locales. Existing notification and pending-undo update checks now generate an actual successful non-undo matching notification without weakening their timing/layout/guard assertions. Tour copy and user guide updated, new cumulative DE/EN v0.9.0 note.
- Local check and pinned exact Chromium/WebKit CI required; no installed hardware-specific change.

## Next session

Independent review, both CI, Developer exact merge and Closer cumulative hold with #69. No isolated release or owner testing wait.

CI attempt1 cancelled near the 20-minute job limit after Ubuntu mirror package fetch took 16m42; actual browser installation succeeded. One authorized exact ordinary job retry completed 120 passes/2 expected skips/4 failures. Three new notification fixture failures were old planned rows still exiting (disabled but present); await actual onExited removal, without changing production or timing assertions. Fourth was the prior T19 visible urgency-label activation symptom in WebKit. Keep literal pointer activation and checked/persistence assertions; explicitly verify date blur/label viewport and capture bounded synthetic event types/checked state if it recurs. No claimed root cause or disabled checks; fresh exact CI required.

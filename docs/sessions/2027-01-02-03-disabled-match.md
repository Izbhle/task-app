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

Fresh corrected CI 53282315114: 122 passed/2 expected skips/2 failed. Actual compact WebKit trace from existing no-blur date reset case: pointerdown:switch-label checked=false → focusout:date → focusin:DIV → pointerup:DIV → click:DIV. The associated checkbox never receives native click/input/change, so this is premature native focus/layout retargeting, not a React checked-state rollback. Scoped production label mousedown default prevention applies only to primary mouse activation while a date/time input inside the same dialog is focused; native label click/keyboard and touch scrolling remain. Existing no-blur pointer, event forwarding, keyboard toggles/persistence and T19 remain actual regressions. Toast coexistence fixture now freezes synthetic time for actual named matches and advances exactly the previous 1500/1800/1800ms intervals, removing CI wall time from inter-arrival timing. No timing assertion removed. Fresh exact review/CI.

Exact e1f6 ordinary 53283197469: both urgency cases now passed; 122 passed/2 expected skips, two failures solely informational expiry fixture (early Chromium, late WebKit). MUI Snackbar pauses on mouse enter/focus/window blur and resumes with half duration; actual moving pointer through the modal after first toast can perturb this nominal unpaused-duration case. Keep pointer outside both arrivals and exercise real keyboard matching; preserve the exact 1500/1800/1800ms intervals, split the latter advances at expiry/Fade-exit boundaries so React can commit exit timers, assert remaining active toast. Bounded synthetic event trace on recurrence. This isolates unpaused timing, not a production timer change or a confirmed timer defect. Existing pointer/real layout/hover and update guard assertions remain.

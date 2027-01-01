# ADR 0014 · Interactive first-start practice

Status: accepted in feature scope; deployment acceptance tracked separately.

## Context

A new user needs to understand the difference between collecting tasks, accepting eligible tasks, handling recurring goals and reviewing outcomes. Independent blind naming checks showed that the former "planned" and "draw" terms suggested a scheduled list or a random/previewed selection. Count labels could mean units of measurement or completed progress. A walkthrough should remain accurate as the actual product evolves and must never seed a real installation with demonstration records.

## Decision

Use an optional interactive practice journey through the actual planner screens. Its semantic chapters and localized copy live in the app, with browser regression scenarios that operate the real controls and verify actual outcomes. When a chapter changes screens, first keep the current screen and step visible, name and outline the real destination tab or Settings gear, and focus it with accessible instructions. The outline gently expands/contracts for three cycles (4.2 seconds total), then stays marked; reduced motion is static and visual timing never controls navigation. The user selects the highlighted control to arrive; reaching the same route through an ordinary planner action or an unhighlighted control does not advance the chapter. There is no timed switch or restricted navigation. This also applies to the opening move and backward steps; cancel restores the current explanation, or guides a return to the current chapter if the user explored another screen, while exit always drops practice. On the final chapter a single Finish action completes practice and returns to the starting view; Back remains available. Same-screen chapters continue directly. Keep core route IDs and storage schema stable; use explicit visible terms for the task pool, archive, automatic matching, manual moves/direct creation, recurring time windows and goal target counts. The matching action is a one-time deterministic move, not a random draw, choice list or background automation.

Practice uses a fresh in-memory store with the same validated domain transactions and inverse operations as the actual database. It receives synthetic local examples, never reads or writes real user data, and disables external file operations, real language changes during practice, badge changes and automatic page reload. Actual workspace state stays available to resume after practice. At first start a real language selection is available before entering practice. Completion/skip is a local installation fact, stored atomically with initial workspace creation or updated separately on the workspace row, outside the strict planner state and portable backup. An existing row with no marker predates onboarding. A pending tour restarts after interruption; completed/skipped tours remain opt-in in Settings. Each environment's existing database isolation applies.

## Alternatives and consequences

A slide deck or copied mock of the app would drift and fail to exercise actual behavior. Seeding and then deleting real planner records is unsafe across reload, backup or concurrent windows. A separate localStorage flag would leave a race between initial workspace creation and marking a pending tour. The chosen design keeps the practice transport separate and the real data contracts unchanged. No separate app build, backend, permission, telemetry, database schema version or backup format is needed.

Maintaining the app's chapter list, copy and actual interaction tests alongside affected feature changes keeps one executable UX reference rather than a parallel document describing a possibly stale UI.

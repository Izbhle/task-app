# Aufgaben und Vorsätze

## Start each session

1. Read this file, README.md, docs/adr/ and the latest entry in docs/sessions/. Check branch, remote, status and recent commits. Preserve unrelated edits.
2. Identify the user outcome and corresponding T01–T20 cases in docs/acceptance.md. Pick a small end-to-end change. Implement, run checks, inspect the result and repair failures autonomously. Record unresolved product choices. Ask only when scope, authority or a consequential choice is unclear.
3. Work in the one root application. Use focused feature branches and PRs into main. PRs and main pushes run checks only. Publish GitHub Pages only when the owner requests a deployment. Tags identify immutable verified revisions and do not deploy by themselves. Deploy an exact tag and environment through the explicit owner-authorized workflow after the corresponding acceptance gate; verify the live build. See ADR 0011. A request to change code alone does not authorize a merge, release, changing repository settings or uploading user data.
4. Skip desktop previews and standalone desktop downloads. Share the GitHub PR and verification results for review. Keep running automated browser tests.
5. Follow the [small-task workflow](docs/small-tasks.md) when the owner requests the two-subagent procedure.

## Design contract

- German by default, with English available under Settings. One person on one iPhone. Empty first launch. Cold start on Aktuell. Keep Aktuell, Vorgeplant, Abgeschlossen, Vorsätze in that order. Settings via the gear, return to the same board.
- Protect attention. Aktuell lists open intentions first in their manual order, then critical work by effective deadline, then other work by acceptance. Nächste Aufgabe asks for places and takes exactly one eligible task. Never offer alternatives there. Manual choice lives in Vorgeplant. Allow multiple active tasks.
- Goals use free text with a target and notes for the current period. Each resets independently at local midnight daily, on Monday or on the first of each month. Weekly is the default. Change open schedules immediately and finished schedules at their old boundary. Count 1–50 units per period. Default to one. Use a native picker with − and + controls and show progress beside a segmented bar. Keep the final completion button and archive partial progress on reset. See ADRs 0005 and 0007. Preserve the actual outcome neutrally, without scores, streaks or failure colors.
- Follow the handover’s quiet mobile layout. Pale gray-green canvas, dark forest type, generous rounded white MUI accordions, violet repeat icon and tint for intentions, deep green primary button above persistent navigation. Reserve red plus symbol and words for urgent warnings. Keep dates local, 24-hour time, optional fields tucked away and the title immediately editable.
- Use central theme tokens, system fonts and bundled assets. Support 320px, enlarged text, safe areas, light/dark, reduced motion, visible focus, meaningful labels, keyboard alternatives to dragging and roughly 44px targets. Check actual screens and keyboard flows.
- Private by design. Keep all personal state on-device. No accounts, telemetry, runtime CDN, remote data access, location lookup or cloud sync. Never put user content in URLs, logs, fixtures, caches or commits.

## Engineering discipline

- Use strict TypeScript, named domain concepts and small focused modules. Keep React presentation, transactional persistence and pure domain rules separate. Inject time, pass stable IDs and use calendar operations for local days. Avoid implicit clocks in rules, unsafe type assertions, duplicated derived state and speculative abstractions.
- Treat persistence and backup formats as contracts. Validate untrusted input at the boundary, version changes and cover migrations with fixtures. Reconcile time before mutations. Commit one atomic change, surface failures, never erase data as recovery.
- Test behavior at boundaries with synthetic data and fixed clocks. Add a regression test with fixes. Keep dependencies minimal, lockfile tracked, and use npm ci. Run npm run check and npm run e2e from the repository root before handoff. Inspect git diff --check and staged files. Never commit generated output, downloads or secrets.
- Record consequential technical decisions as numbered ADRs with context, decision, alternatives, consequences and status. Supersede earlier decisions explicitly. Keep README and acceptance status current.
- For every implementation session add docs/sessions/YYYY-MM-DD-NN-topic.md using the template. Include base revision, changes by path, evidence, assumptions, remaining risks and a concrete next task. Distinguish tested behavior from intended behavior, especially on iOS. Use a focused commit and verify the remote revision when asked to push.

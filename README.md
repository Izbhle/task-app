# Aufgaben und Vorsätze

An iPhone-first planner that works offline after the first successful load. No account or server-side data. Start with an empty real workspace. On first start, an optional interactive tour guides you through the actual app with temporary practice data. Skip or complete it once; replay it in **Einstellungen**. Add a task under **Aufgabenpool**, then choose **Aktuell → Passende Aufgabe finden → Passende Aufgabe automatisch übernehmen**. Leave the places empty to select an unrestricted task. **Vorsätze** holds daily, weekly and monthly intentions and **Archiv** shows outcomes. Existing installations are not interrupted by the tour.

## Interface language

The planner starts in German. Choose **Einstellungen → Sprache → English** to switch, or **Settings → Language → Deutsch** to switch back. Both languages work offline. The choice is saved on this browser or installation. Tasks, goals, notes and your other planner data keep their original wording.

## Guided practice and naming

The tour uses the real planner UI and domain transactions in a disposable in-memory workspace. When a chapter moves to another screen, including the first chapter, the current screen stays visible and the destination tab or Settings gear is outlined and named (a brief, gentle pulse unless reduced motion is enabled). Select that actual control to continue, or return to the current step (with a guided return if you have explored another screen). Same-screen chapters continue directly. The final chapter has one Finish action and Back; finishing discards practice and returns to the starting view. Nothing created, edited or completed in practice is imported into actual data; file actions and badge changes are disabled and automatic reload waits until the tour exits. Completion/skip are stored locally per installation/environment, outside exported planner data. Interrupted first-start practice starts over safely. See [ADR 0014](docs/adr/0014-onboarding.md). The canonical maintained journey is the semantic chapter list in `src/ui/Onboarding.tsx` with the localized catalog and `tests/onboarding.spec.ts` exercising real navigation and operations. When app behavior or labels change, reconcile affected steps and tests with it.

## Optional task dates

Use the native date and time pickers. To remove an optional value, choose **Startdatum löschen**, **Frist löschen** or **Uhrzeit löschen** and save. Clearing the time keeps the date and importance. Clearing the deadline removes both its time and importance.

## Recurring goals

Choose **Vorsätze → Neuer Vorsatz → Wiederholung** or edit an existing goal. **Täglich** resets at local midnight, **Wöchentlich** on Monday and **Monatlich** on the first of each month. Each goal resets independently. Use **Aktuell** to change the current target or notes, finish the goal or skip this period. Under **Einstellungen** you can enable reminders for each frequency.

Changing an open goal takes effect immediately and preserves any temporary target and notes. If it is already done or skipped, the editor shows when the new schedule will start. The archived result stays unchanged. After time away, the app records each missed open period once.

Set **Standardziel (Anzahl)** under **Vorsätze**. Use − and + or tap the number to pick 1–50 on any schedule. To adjust just this day, week or month, open the goal in **Aktuell**, choose the target edit button and change **Ziel für diesen Zeitraum (Anzahl)**. Each segment on the card represents one unit. The number beside the bar shows the exact count. **Einheit abgeschlossen** records one unit. The last unit uses the original completion button. The archive preserves partial counts when a period ends.

Existing goals start with one unit. Export before updating. This build reads v1, v2 and v3 backups and writes v3. Earlier builds cannot open upgraded data.

## Run locally

Use Node 24 and npm on Linux or macOS. Run all commands at the repository root.

```sh
npm ci
npm run dev
```

Open the printed local URL with the path `/task-app/`. To exercise the service worker, use the production build on localhost or HTTPS.

```sh
npm run check
npx playwright install --with-deps chromium webkit
npm run e2e
npm run preview
```

The check command runs Prettier, ESLint, Vitest with Europe/Berlin fixtures, strict TypeScript and Vite. Browser tests start the built preview on port 4173. Use `npm run format` to apply formatting. The app itself uses the device time zone. See [acceptance evidence](docs/acceptance.md) for what has been verified.

## Install on iPhone

1. Open [Aufgaben und Vorsätze](https://izbhle.github.io/task-app/) in Safari. No sign-in is required.
2. Choose **Teilen → Zum Home-Bildschirm** and open the installed app online. Use the installed app for your data. Safari and the installed app can have separate storage.
3. Wait for **Offline verfügbar** in settings. Create a disposable task, close the app, enable airplane mode and reopen from the Home Screen. Draw and complete the task. Reopen to check history. Test an export before relying on the installation.
4. Open the app online to check for updates. Updates apply automatically when the app is quiet, with no open editor, pending write or undo action; another open window in the same environment can defer activation. Save or cancel edits normally. Older installations may still need one final close and reopen to receive this behavior. Back up before changing versions or origins.

**Einstellungen** shows the version of the app you have open, including offline. Tagged releases display their release tag. Builds without a release tag show **Entwicklungsbuild**.

## Storage and recovery

The app stores records in this browser’s IndexedDB. Browser cleanup, removing the app, device loss or storage pressure can erase local state. There is no remote restore. The app handles elapsed deadlines and missed weeks when it resumes. Badges depend on platform support and permission. Closed-app notifications are not guaranteed.

- In **Einstellungen → Datensicherung**, choose **Daten exportieren**. Save the dated JSON file somewhere private and check that it exists. Its contents are readable. The export timestamp records a download request and cannot verify the saved file. Back up regularly and before updates.
- To restore or move devices, open the destination app, export any data to keep, choose **Daten importieren**, select a v1, v2 or v3 backup, check the counts, then confirm **Alles ersetzen**. Cancel to leave data untouched. Import replaces the complete local state. Dates and weeks catch up immediately.
- If a save fails, preserve drafts and backups, check storage space, then retry. If a form is stale, reopen it to see the current value. If an upgrade fails, keep the existing browser data, use a known compatible build and recover from a validated backup. Never clear site data as a troubleshooting shortcut.

## Repository and release

- [AGENTS.md](AGENTS.md) defines design intent, quality checks and session handoff. [Decision records](docs/adr/) explain the stack, calendar, storage and delivery choices. The [semantic color guide](docs/style-guide.md) maps theme roles to components. See [session notes](docs/sessions/) before continuing work.
- `src/domain` holds rules and schemas. `src/data` owns transactions and backup parsing. `src/ui` implements the boards, settings and editors. The static German and English catalogs live in `src/i18n`. Browser scenarios live under `tests`.
- Use focused feature branches and PRs. Review workflow, service worker and migration changes before merging.
- PRs, ordinary pushes to main and tags alone publish nothing under the new workflow. The owner-approved routine policy gives the Tester responsibility for candidate testing and exact production promotion when **all included PRs** pass required automated and acceptance checks. Ask the owner only for genuine real-iPhone cases, exceptional cutover or other consequential exceptions. Existing stable procedure remains in effect until the safe transition is merged and active. See [ADR 0011](docs/adr/0011-environment-deployment.md).
- Production stays at `/task-app/`; the test uses `/task-app/test/`. Each revision produces one compiled application bundle with environment-specific static identity and routing. The test database, preference, cache and backup namespaces differ from production. Never use personal data in testing; backups are not accepted across environments.
- A one-time separately approved legacy routing bootstrap is needed before publishing any candidate. The existing v0.4.4 production worker intercepts nested paths until its narrowly patched replacement activates. Save edits, open production online, close all production windows and reopen; normally use a confirmed fresh isolated context. A separately authorized existing-context first rollout is permitted only from the exact verified bootstrap receipt, as specified in ADR 0011. Stale legacy shells can reconcile production before edits. Never edit unless TEST and the exact test version are visible; use synthetic data only, do not import production data or clear personal site data. Real-device acceptance remains required where applicable.
- After bootstrap and truthful confirmation of a permitted client context, the Tester submits `/task-app-release` structured requests on an included merged PR using the existing owner-authenticated connector. A distinct `tag` request creates/verifies the immutable tag; an explicit `deploy` request selects that exact tag, SHA, target and actual live receipt. Tag and deploy are not coupled. For future releases under [ADR 0012](docs/adr/0012-single-version-tag.md), create one regular version tag for test and, after all included PRs pass, explicitly deploy that **same tag and SHA** to production with exact included PR numbers and the private acceptance ledger digest. Production version comes from the live receipt, not the newest tag; no second tag. Do not paste raw acceptance evidence in public comments. See [request format and recovery](docs/adr/0011-environment-deployment.md#explicit-tester-release-request).
- Before merging or activating the cutover, verify the exact historical GitHub Actions run inventory and pinned v0.4.4 baseline in ADR 0011. The owner accepted the bounded residual deliberate-rerun risk until the existing window expires; no old reruns or settings changes. A changed inventory, active historical job, changed live baseline or missing continuation marker stops cutover. After expiry the ordinary verified-expiry rule applies. No permanent extra review gate or duplicate ordinary approval.
- Verify actual served versions and receipt hashes after each deployment. A failed prepublish verification leaves the previous site untouched; a failed check of an already published site needs reconciliation. Never retry against stale state. Reverting code cannot undo a local database upgrade.

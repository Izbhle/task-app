# Aufgaben und Vorsätze

An iPhone-first planner that works offline after the first successful load. No account or server-side data. Start with an empty list. Add a task under **Vorgeplant**, then choose **Aktuell → Nächste Aufgabe → Aufgabe ziehen**. Leave the places empty to draw an unrestricted task. **Vorsätze** holds daily, weekly and monthly intentions and **Abgeschlossen** shows outcomes.

## Interface language

The planner starts in German. Choose **Einstellungen → Sprache → English** to switch, or **Settings → Language → Deutsch** to switch back. Both languages work offline. The choice is saved on this browser or installation. Tasks, goals, notes and your other planner data keep their original wording.

## Optional task dates

Use the native date and time pickers. To remove an optional value, choose **Startdatum löschen**, **Frist löschen** or **Uhrzeit löschen** and save. Clearing the time keeps the date and importance. Clearing the deadline removes both its time and importance.

## Recurring goals

Choose **Vorsätze → Neuer Vorsatz → Wiederholung** or edit an existing goal. **Täglich** resets at local midnight, **Wöchentlich** on Monday and **Monatlich** on the first of each month. Each goal resets independently. Use **Aktuell** to change the current target or notes, finish the goal or skip this period. Under **Einstellungen** you can enable reminders for each frequency.

Changing an open goal takes effect immediately and preserves any temporary target and notes. If it is already done or skipped, the editor shows when the new schedule will start. The archived result stays unchanged. After time away, the app records each missed open period once.

Set **Einheiten als Standard** under **Vorsätze**. Use − and + or tap the number to pick 1–50 on any schedule. To adjust just this day, week or month, open the goal in **Aktuell**, choose the target edit button and change **Einheiten für diesen Zeitraum**. Each segment on the card represents one unit. The number beside the bar shows the exact count. **Einheit abgeschlossen** records one unit. The last unit uses the original completion button. The archive preserves partial counts when a period ends.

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
4. To update, open the app online. When prompted, save edits, close all app windows and reopen. A new worker waits for the previous one to finish. Back up before changing versions or origins.

**Einstellungen** shows the version of the app you have open, including offline. Tagged releases display their release tag. Builds without a release tag show **Entwicklungsbuild**.

## Storage and recovery

The app stores records in this browser’s IndexedDB. Browser cleanup, removing the app, device loss or storage pressure can erase local state. There is no remote restore. The app handles elapsed deadlines and missed weeks when it resumes. Badges depend on platform support and permission. Closed-app notifications are not guaranteed.

- In **Einstellungen → Datensicherung**, choose **Daten exportieren**. Save the dated JSON file somewhere private and check that it exists. Its contents are readable. The export timestamp records a download request and cannot verify the saved file. Back up regularly and before updates.
- To restore or move devices, open the destination app, export any data to keep, choose **Daten importieren**, select a v1, v2 or v3 backup, check the counts, then confirm **Alles ersetzen**. Cancel to leave data untouched. Import replaces the complete local state. Dates and weeks catch up immediately.
- If a save fails, preserve drafts and backups, check storage space, then retry. If a form is stale, reopen it to see the current value. If an upgrade fails, keep the existing browser data, use a known compatible build and recover from a validated backup. Never clear site data as a troubleshooting shortcut.

## Repository and release

- [AGENTS.md](AGENTS.md) defines design intent, quality checks and session handoff. [Decision records](docs/adr/) explain the stack, calendar, storage and delivery choices. See [session notes](docs/sessions/) before continuing work.
- `src/domain` holds rules and schemas. `src/data` owns transactions and backup parsing. `src/ui` implements the boards, settings and editors. The static German and English catalogs live in `src/i18n`. Browser scenarios live under `tests`.
- Use focused feature branches and PRs. Review workflow, service worker and migration changes before merging.
- PRs and pushes to main run checks only. GitHub Pages publishes a new release tag such as `v1.2.3` after verifying that its commit is in main and passing the full test suite. Prerelease tags such as `v1.2.3-rc.1` are ignored. See [ADR 0006](docs/adr/0006-tagged-pages.md).
- For an approved release, fetch main and tags, verify the intended commit and choose a new version. For example, run `git tag -a v1.2.3 <approved-sha> -m "Release v1.2.3"` and `git push origin refs/tags/v1.2.3`. Push one tag at a time. Never move a published tag.
- In Actions, follow **Release tag** and then **Check and release**. Verify the [live app](https://izbhle.github.io/task-app/) after deployment. A failed check leaves the previous build live. Retry only the intended release run. Replaying a historical release can roll the site back to a build incompatible with local data.
- Pages projects on one hostname share an origin. Other scripts there can access IndexedDB. Host only trusted projects together or choose a separate origin. Export and restore when changing origins. Keep personal data and exports out of Git and Actions.

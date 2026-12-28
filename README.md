# Aufgaben und Vorsätze

A German, iPhone-first planner that works offline after the first successful load. No account or server-side data. Start with an empty list. Add a task under **Vorgeplant**, then choose **Aktuell → Nächste Aufgabe → Aufgabe ziehen**. Leave the places empty to draw an unrestricted task. **Vorsätze** holds daily, weekly and monthly intentions and **Abgeschlossen** shows outcomes.

## Recurring goals

Choose **Vorsätze → Neuer Vorsatz → Wiederholung** or edit an existing goal. **Täglich** resets at local midnight, **Wöchentlich** on Monday and **Monatlich** on the first of each month. Each goal resets independently. Use **Aktuell** to change the current target or notes, finish the goal or skip this period. Under **Einstellungen** you can enable reminders for each frequency.

Changing an open goal takes effect immediately and preserves any temporary target and notes. If it is already done or skipped, the editor shows when the new schedule will start. The archived result stays unchanged. After time away, the app records each missed open period once.

The branch upgrades existing goals to weekly automatically. Export before updating. This build reads v1 and v2 backups and writes v2. Earlier builds cannot open upgraded data.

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

## Storage and recovery

The app stores records in this browser’s IndexedDB. Browser cleanup, removing the app, device loss or storage pressure can erase local state. There is no remote restore. The app handles elapsed deadlines and missed weeks when it resumes. Badges depend on platform support and permission. Closed-app notifications are not guaranteed.

- In **Einstellungen → Datensicherung**, choose **Daten exportieren**. Save the dated JSON file somewhere private and check that it exists. Its contents are readable. The export timestamp records a download request and cannot verify the saved file. Back up regularly and before updates.
- To restore or move devices, open the destination app, export any data to keep, choose **Daten importieren**, select a v1 or v2 backup, check the counts, then confirm **Alles ersetzen**. Cancel to leave data untouched. Import replaces the complete local state. Dates and weeks catch up immediately.
- If a save fails, preserve drafts and backups, check storage space, then retry. If a form is stale, reopen it to see the current value. If an upgrade fails, keep the existing browser data, use a known compatible build and recover from a validated backup. Never clear site data as a troubleshooting shortcut.

## Repository and release

- [AGENTS.md](AGENTS.md) defines design intent, quality checks and session handoff. [Decision records](docs/adr/) explain the stack, calendar, storage and delivery choices. See [session notes](docs/sessions/) before continuing work.
- `src/domain` holds rules and schemas. `src/data` owns transactions and backup parsing. `src/ui` implements the boards, settings and editors. Browser scenarios live under `tests`.
- Initial scaffold on main. Once settled, use focused feature branches and PRs. Protect main, require the check job and review release workflow, service worker and migration changes.
- For a first authorized release, set **Settings → Pages → Build and deployment → Source → GitHub Actions**. Restrict the github-pages environment to main. Run **Actions → Check and release → Run workflow** on main. Only a successful manual main run deploys. Regular pushes and PRs run checks.
- Pages projects on one hostname share an origin. Other scripts there can access IndexedDB. Host only trusted projects together or choose a separate origin. Export and restore when changing origins. Keep personal data and exports out of Git and Actions.

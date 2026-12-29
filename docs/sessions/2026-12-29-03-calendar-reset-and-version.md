# 2026-12-29 · 03 · Reset task dates in the calendar and show the app version

## Starting point

On `fix/calendar-reset-and-version` from `origin/main` at `9f95761`, make reset clear an existing optional task date from inside its calendar (T05–T06, T19) and show the running app version offline (T18).

## What changed

- `src/ui/DateField.tsx` and `src/ui/Editors.tsx` use a bundled calendar for the task start date and deadline. Reset clears the field in the draft. The existing deadline change clears the time and important flag when its date is removed. Calendar selection and reset use the existing task save transaction. See [ADR 0009](../adr/0009-optional-task-dates.md).
- `src/ui/Settings.tsx` shows the running build version. `.github/workflows/check.yml` exports the release tag after verification and before the build. Both languages have a development label for builds without the release environment variable. See [ADR 0006](../adr/0006-tagged-pages.md).
- `tests/date-reset.spec.ts`, `tests/app.spec.ts` and `tests/language.spec.ts` cover in-calendar reset on saved dates, keyboard navigation and focus return, distant date selection and the app version on an offline cold start. Workspace data and backups require no migration.

## Verification

Verification is CI-only. The pull request runs `npm run check` and `npm run e2e` with Chromium and WebKit on Linux. No physical iPhone test or publication was performed in this session.

## Next session

On an installed iPhone with an approved tagged build, confirm the version in Settings online and offline. Edit a task with both dates set, reset them inside their calendars, save, then reopen. Check both languages and VoiceOver, including focus after reset and Cancel.

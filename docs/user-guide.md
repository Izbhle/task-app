# Using Aufgaben und Vorsätze

[Open the app](https://izbhle.github.io/task-app/) · [Back to the README](../README.md)

## Your first visit

On iPhone, open the app in Safari, use **Teilen → Zum Home-Bildschirm** (Share → Add to Home Screen), and open the installed app online. Use the installed app for your data: Safari and the installed app can have separate storage.

The planner starts in German. Choose **Einstellungen → Sprache → English** to switch, or **Settings → Language → Deutsch** to switch back. Both languages work offline. The choice is saved on this browser or installation. Tasks, goals, notes and your other planner data keep their original wording.

The optional interactive introduction uses a disposable practice workspace, not your actual planner data. Follow the highlighted real control, starting with goals, then tasks and their places/time windows, and finally Archive. Brief cues explain why and the progress bar tracks completed actions; the outline gently pulses unless reduced motion is enabled. Cancel an editor to retry its step, restart or exit practice at any time, or finish to discard practice and return to the starting view. You can skip the introduction or replay it from **Einstellungen → Einführung wiederholen**. Existing users are not interrupted by the tour.

## Everyday use

- In **Aufgabenpool** (Task pool), add tasks. A title is enough; priority, available places, recurring time windows, start dates and deadlines are optional.
- In **Aktuell** (Now), select **Passende Aufgabe finden** (Find a matching task), then confirm the named task. Choose one or more places, or leave them empty to select a task without place restrictions. The app shows exactly one eligible task by urgency, priority and pool order. Confirm that named task to move it to Now; if it changes, check and confirm the new choice. Without a match, the action is inactive; adjust the places or cancel. No choice is saved until a task is confirmed. A last chance can be earlier than its deadline if a time window ends first.
- You can move a task to Now manually from the task pool, bypassing the automatic place and time filters, or create one directly in Now. Several tasks can be active at once. Open an active task to add notes, complete or cancel it; Undo can reverse the action.
- Set up named **Orte** (Places) and **Zeitfenster** (Time windows) in Settings. Time windows repeat on chosen weekdays and hours. The app asks where you are but never looks up your actual location.
- **Vorsätze** (Goals) holds recurring intentions and **Archiv** (Archive) shows completed, cancelled and expired tasks and past goal periods, including partial progress.

## Optional task dates

Use the native date and time pickers. To remove an optional value, choose **Startdatum löschen**, **Frist löschen** or **Uhrzeit löschen** and save. Clearing the time keeps the date and importance. Clearing the deadline removes both its time and importance.

## Recurring goals

Choose **Vorsätze → Neuer Vorsatz → Wiederholung** or edit an existing goal. **Täglich** resets at local midnight, **Wöchentlich** on Monday and **Monatlich** on the first of each month. Each goal resets independently. Use **Aktuell** to change the current target or notes, finish the goal or skip this period. Under **Einstellungen** you can enable reminders for each frequency.

Changing an open goal takes effect immediately and preserves any temporary target and notes. If it is already done or skipped, the editor shows when the new schedule will start. The archived result stays unchanged. After time away, the app records each missed open period once.

Set **Standardziel (Anzahl)** under **Vorsätze**. Use − and + or tap the number to pick 1–50 on any schedule. To adjust just this day, week or month, open the goal in **Aktuell**, choose the target edit button and change **Ziel für diesen Zeitraum (Anzahl)**. Each segment on the card represents one unit. The number beside the bar shows the exact count. **Einheit abgeschlossen** records one unit. The last unit uses the original completion button. The archive preserves partial counts when a period ends.

New goals default to one unit. Older goals migrated from before unit tracking also start with one unit. Back up before changing versions. Current backups use v3; v1 and v2 backups can also be imported. Earlier builds cannot open upgraded data.

## Offline use and updates

Wait for **Offline verfügbar** (Available offline) in Settings. If you want to check offline use before relying on your installation, create a disposable task, close the app, enable airplane mode and reopen from the Home Screen. Find and complete that task, then reopen to check the archive. Test a backup export before relying on the installation.

Open the app online to check for updates. Updates apply automatically when the app is quiet, with no open editor or practice tour, pending write or undo action; another open window in the same environment can defer activation. Save or cancel edits normally. Older installations may still need one final close and reopen to receive this behavior. Back up before changing versions or origins.

**Einstellungen** (Settings) shows the version of the app you have open, including offline. Tagged releases display their release tag. Builds without a release tag show **Entwicklungsbuild**.

## Storage and recovery

The app stores records locally on this browser or installation. Browser cleanup, removing the app, device loss or storage pressure can erase local state. There is no remote restore. The app handles elapsed deadlines and missed periods when it resumes. Badges depend on platform support and permission. Closed-app notifications are not guaranteed.

- In **Einstellungen → Datensicherung**, choose **Daten exportieren**. Save the dated JSON file somewhere private and check that it exists. Its contents are readable. The export timestamp records a download request and cannot verify the saved file. Back up regularly and before updates.
- To restore or move devices, open the destination app, export any data to keep, choose **Daten importieren**, select a v1, v2 or v3 backup, check the counts, then confirm **Alles ersetzen**. Cancel to leave data untouched. Import replaces the complete local state. Dates and periods catch up immediately.
- If a save fails, preserve drafts and backups, check storage space, then retry. If a form is stale, reopen it to see the current value. If an upgrade fails, keep the existing browser data, use a known compatible build and recover from a validated backup. Never clear site data as a troubleshooting shortcut.

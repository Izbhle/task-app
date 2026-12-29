# 2026-12-29 · 05 · End editing after iPhone picker Reset

## Starting point

From origin/main at 88fb89d (v0.4.3) on fix/dismiss-native-task-reset. The owner confirmed that Reset clears the value on iPhone but leaves the native picker open (T05–T06, T19).

## What changed

- `src/ui/Editors.tsx` blurs the focused optional task field when an iPhone input event empties its previously set value. Incomplete keyboard values flagged by the browser are excluded. The app still handles changes, blur and its clear buttons. No data migration.
- `tests/date-reset.spec.ts` simulates the iPhone event sequence for the start date, deadline and time. It checks that normal selection retains focus and that a desktop input can be cleared without moving focus.

## Verification

WebKit's [native Reset handler](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKDateTimeInputControl.mm) requests an empty value. Its end-editing handler removes the native picker presentation. See the pull request's GitHub Actions run for formatting, lint, unit tests, build and Chromium and WebKit automation. No desktop preview or publication.

## Next session

On an installed iPhone running an approved tagged build, reopen a task with all three fields set. Use Reset in each native picker, verify the picker closes, save and reopen the task. Check focus with VoiceOver. Playwright verifies DOM focus and cannot observe the iOS picker itself.

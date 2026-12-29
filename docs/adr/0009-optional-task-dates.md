# 0009 · App calendar for optional task dates

Accepted · 2026-12-29

## Context

The iPhone system date picker's reset restores the value that was present when the calendar opened. That leaves an existing task date set. The separate editor buttons introduced earlier could clear a date but did not change the behavior inside the calendar.

## Decision

Use the same localized app calendar for both optional task dates. Its reset clears the selected field in the draft and closes the calendar. Deadline reset also clears the time and important flag. Save commits the task through the existing transaction. Dates retain their existing local calendar and storage formats.

## Alternatives and consequences

The browser controls the native calendar actions and their labels. The app calendar owns selection and reset and supports month and year navigation, keyboard date selection, and focus return. The project maintains that calendar alongside the other editor controls. Test VoiceOver and touch on an installed iPhone before relying on device verification.

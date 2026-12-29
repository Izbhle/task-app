# 2026-12-28 · 11 · German and English interface

## Starting point

On feature/i18n from main at 058b8eb, add an offline German and English interface. The change touches onboarding, recurring goals, backup and restore, offline use and accessible labels (T01, T12, T17–T20).

## What changed

- `src/i18n` bundles two typed catalogs and stores the selected language on this installation. Settings switches the language live. German is the default.
- `src/ui` renders localized navigation, board and archive details, editors, settings, status messages, accessibility labels and calendar displays. `src/domain` and `src/data` pass structured results and error codes to the UI.
- Workspace records, backup formats and time calculations stay compatible. The locale does not travel in a backup. [ADR 0008](../adr/0008-interface-language.md) records the decision.

## Verification

Review found that English High and Low submitted translated labels. The editor now stores the canonical priority. A browser regression selects High, reloads the task, verifies the editor and switches back to German.

Catalog parity and calendar display coverage live under `src/i18n` and `src/ui`. New Chromium and WebKit scenarios cover the English UI, preserved content, switching and an offline cold start. GitHub Actions runs `npm run check` and `npm run e2e` on the pull request. This change has no device run or publication.

## Next session

When testing an approved tagged release, install it on iPhone, switch languages offline and check VoiceOver pronunciation, the date and time controls and the Settings picker.

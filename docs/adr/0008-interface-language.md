# 0008 · Bundled interface translations

Accepted · 2026-12-28. Updates the German-only interface decision in [0001](0001-offline-pwa.md).

## Context

The planner needs German and English on a single device, including during offline use. Tasks, goals, history and existing backups must stay portable between languages.

## Decision

Bundle the German and English catalogs at build time. German is the default. Settings can switch the interface immediately. Store the preference in localStorage for this browser or PWA installation. Keep it outside the workspace and backup format. Format display dates for the chosen locale using the device time zone. Keep 24-hour time, local calendar boundaries, stored identifiers and user-entered text. Set the document language and title from the selection. The install manifest retains the default German name and the existing app identity.

Domain rules return language-independent results and errors. The interface turns them into text on render.

## Alternatives and consequences

Fetching catalogs on demand could leave languages unavailable offline. Bundling two small catalogs in the application shell covers both languages from the first successful installation. Native browser and device controls may follow their host language. The locale preference stays on the installation when planner data is restored or moved elsewhere.

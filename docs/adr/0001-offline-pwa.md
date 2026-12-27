# 0001 · Single-device offline PWA

Accepted · 2026-12-27

## Context

A person should be able to plan, draw, finish and back up work on an iPhone away from a development computer. Location names, weekly goals and notes are private. A network connection may be unavailable.

## Decision

Ship one German React and strict TypeScript application via Vite. MUI supplies accessible controls and theme tokens. Bundle assets and fonts locally or use system fonts. The first visit and checking for static releases need HTTPS connectivity. Once installed, the entire user workflow runs locally, including JSON backup and recovery. No app account, API, sync, analytics, remote fonts, push server or geolocation. All places are explicit choices.

A generated Workbox service worker precaches the versioned shell under /task-app/. Let a new worker wait until all old windows close. Never reload an editing session to force an update. Personal data belongs in IndexedDB and stays out of URLs and cache keys.

## Alternatives and consequences

A hosted API could enable sharing but would require servers, identity and a privacy model. A native app adds a separate signing and distribution path. The PWA fits the single-device goal. Browser storage can be evicted. Users need backups. iOS controls background execution and badges, so reconcile on return and promise no scheduled alerts while closed. Verify updates and offline startup on actual iOS before release.

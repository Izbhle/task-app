# Developer documentation

[Back to the README](../README.md) · [User guide](user-guide.md)

Start with [AGENTS.md](../AGENTS.md) for the design contract, quality checks and session handoff. Follow the [small-task workflow](small-tasks.md), read the [decision records](adr/) and latest [session notes](sessions/), and use the [semantic color guide](style-guide.md) for component themes.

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

The check command runs Prettier, ESLint, Vitest with Europe/Berlin fixtures, strict TypeScript and Vite. Browser tests start the built preview on port 4173. Use `npm run format` to apply formatting. The app itself uses the device time zone. See [acceptance evidence](acceptance.md) for what has been verified.

## Project structure

- `src/domain` holds rules and schemas. `src/data` owns transactions, IndexedDB persistence and backup parsing.
- `src/ui` implements the boards, settings and editors. The static German and English catalogs live in `src/i18n`.
- Browser scenarios live under `tests`. The [acceptance ledger](acceptance.md) distinguishes automated evidence from remaining physical-device checks.

## Maintaining the guided journey

[ADR 0014](adr/0014-onboarding.md) explains the interactive introduction and its isolation guarantees. The canonical maintained journey is the semantic chapter list in [Onboarding.tsx](../src/ui/Onboarding.tsx), the localized catalogs in [src/i18n](../src/i18n/) and [onboarding.spec.ts](../tests/onboarding.spec.ts). When app behavior or labels change, reconcile affected steps and tests with it.

The tour uses the actual planner UI and domain transactions in a disposable in-memory workspace. Completion or skip is stored locally per installation/environment, outside exported planner data. File actions and badge changes are disabled, and automatic reload waits until the tour exits. Interrupted first-start practice starts over safely. See [ADR 0013](adr/0013-safe-pwa-updates.md) for the wider update safeguards.

## Delivery and environments

Use focused branches and PRs; independent exact-head review and required CI precede the Developer's merge. Review workflow, service worker and migration changes before merging.

The active release design is defined in [ADR 0011](adr/0011-environment-deployment.md), with the regular single-tag refinement in [ADR 0012](adr/0012-single-version-tag.md). These are the canonical procedures, not this guide. PRs, ordinary main pushes and tags alone publish nothing. The Tester owns candidate testing, explicit deployment and production promotion of the exact accepted tag/SHA after all included PRs pass. Verify the actual served receipt and asset hashes, not just the newest tag; reconcile discrepancies rather than retrying stale requests.

Production stays at `/task-app/`; TEST uses `/task-app/test/`. Each revision produces one compiled application bundle with environment-specific static identity and routing. Test database, preference, cache and backup namespaces differ from production. This is logical separation, not a separate security origin. Verify visible TEST and the exact candidate version before any synthetic edits; never import production data into TEST or clear personal site data.

- [Explicit release request, checks, attestation and recovery](adr/0011-environment-deployment.md#explicit-tester-release-request): use together with ADR 0012, which supersedes the older RC/stable tag-pair procedure. Keep private acceptance records private, never in public release requests.
- [Historical first rollout](adr/0011-environment-deployment.md#first-release-migration): the v0.4.4 routing-only worker bootstrap was an exceptional, completed step, not a routine release prerequisite. [The bounded historical rerun protection](adr/0011-environment-deployment.md#one-time-historical-rerun-cutover-decision) still governs the historical window until verified expiry.
- Do not replay old runs or move tags. Reverting code cannot undo a local database upgrade.

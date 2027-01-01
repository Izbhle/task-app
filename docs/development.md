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

## Security checks

The [Security workflow](https://github.com/Izbhle/task-app/actions/workflows/security.yml) is separate from the existing Check and explicit deployment workflows. Its main-branch badge reports workflow execution, not a certificate of safety or the absence of vulnerabilities.

- CodeQL scans JavaScript and TypeScript on pull requests into main, pushes to main and weekly on Monday. It analyzes source without building or running project scripts. The pull-request job has only read access; GitHub supports CodeQL result uploads from pull-request workflows without the security-events write scope. Only the main/scheduled job grants that scope for uploading results. The reusable workflow does not inherit secrets or increase its caller's permissions. External actions are pinned to full reviewed commit SHAs; the CodeQL bundle is linked to its pinned action version.
- The analysis uploads results to [GitHub code scanning](https://github.com/Izbhle/task-app/security/code-scanning) and reports the result count, without printing SARIF findings in logs or exporting a database. Missing/failed analysis is an error. A nonzero result count warns and requires triage; success of the analysis job itself means the scan and upload succeeded, not that there are zero alerts. GitHub's separate code-scanning results check normally fails a pull request for new high/critical security alerts or errors. Verify applicable checks and inspect reported results before merge; don't dismiss or hide alerts to make a badge green. Existing findings or unavailable alert access need honest follow-up rather than an invented clean result.
- Dependency review runs on pull requests only, failing on newly introduced known vulnerabilities rated moderate or higher in runtime, development or unknown scopes. Lower-severity findings remain visible. Missing dependency snapshots are retried; failures are not suppressed. License policy is separate; this is not a license-compatibility audit or a scan of all existing dependencies. The skipped dependency-review job on main is intentional, not evidence that a PR review ran.
- [Dependabot configuration](../.github/dependabot.yml) requests weekly version-update PRs for the actual npm manifest/lockfile and GitHub Actions, with up to three open version-update PRs per ecosystem. Updates, including security-related ones, receive normal independent review and required CI; there is no auto-merge or automatic deployment. Dependabot alert/security-update settings are separate from this configuration.
- GitHub documents automatic public-repository secret scanning for supported partner patterns. Maintainer alert and push-protection settings are separate; they are not verified by this workflow or its badge. Review the [Security tab](https://github.com/Izbhle/task-app/security) using authorized access; never paste credentials, raw secret findings or private alerts into public reports. No new repository settings, credentials or outside integration are needed by these workflow files.

GitHub references: [advanced CodeQL setup](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/configure-code-scanning/configuring-advanced-setup-for-code-scanning), [workflow configuration and pull-request uploads](https://docs.github.com/en/code-security/reference/code-scanning/workflow-configuration-options), [CodeQL pull-request result checks](https://docs.github.com/en/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/triage-alerts-in-pull-requests), [dependency review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review), [Dependabot version updates](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates), [secret scanning scope](https://docs.github.com/en/code-security/reference/secret-security/secret-scanning-scope).
